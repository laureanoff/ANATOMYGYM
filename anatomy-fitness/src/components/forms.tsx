import { useState } from 'react'
import { useStore, feeRows } from '../data/store'
import type { Student, Income, Expense, Scope, StudentStatus } from '../data/types'
import { TODAY, money, periodLabel, shiftPeriod, uid, norm } from '../lib/format'
import { Modal, Button, Field } from './ui'

const Footer = ({ onClose, form, label }: { onClose: () => void; form: string; label: string }) => (
  <><Button variant="ghost" onClick={onClose}>Cancelar</Button><button form={form} className="shine rounded-[10px] bg-gradient-to-br from-[#ff333d] to-[#bd0a12] px-4 py-2 font-semibold text-white transition hover:brightness-110 active:scale-[.97]">{label}</button></>
)
const Err = ({ msg }: { msg: string }) => (msg ? <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 font-medium text-brand sm:col-span-2">{msg}</p> : null)

export function PaymentForm({ onClose, studentId = '', period: initial }: { onClose: () => void; studentId?: string; period?: string }) {
  const { db, update, toast, period } = useStore()
  const [per, setPer] = useState(initial ?? period)
  const [sid, setSid] = useState(studentId)
  const [q, setQ] = useState('')
  const rows = feeRows(db, per)
  const student = db.students.find((s) => s.id === sid)
  const charge = db.charges.find((c) => c.studentId === sid && c.period === per)
  const [planPick, setPlanPick] = useState('')
  const planId = planPick || charge?.planId || student?.planId || ''
  const plan = db.plans.find((p) => p.id === planId)
  const paid = rows.find((r) => r.studentId === sid)?.paid ?? 0
  const total = charge && charge.planId === planId ? charge.amount : (student?.customFee ?? plan?.price ?? 0)
  const due = Math.max(0, total - paid)
  const [amount, setAmount] = useState<string | null>(null)
  const value = amount ?? (due ? String(due) : '')
  const [date, setDate] = useState(TODAY)
  const [method, setMethod] = useState(db.settings.methods[1] ?? db.settings.methods[0])
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const options = db.students.filter((s) => !s.archived && (s.id === sid || (s.status === 'activo' && norm(s.name).includes(norm(q))))).sort((a, b) => a.name.localeCompare(b.name))
  const periods = Array.from({ length: 24 }, (_, i) => shiftPeriod(shiftPeriod(TODAY.slice(0, 7), 1), -i))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(value)
    if (!student) return setErr('Elegí un alumno.')
    if (!(n > 0)) return setErr(due === 0 ? 'La cuota de este mes ya está paga.' : 'Ingresá un importe mayor a cero.')
    if (n > due) return setErr(`El importe supera el saldo pendiente (${money(due)}).`)
    if (!date) return setErr('Ingresá la fecha del pago.')
    update((d) => ({
      ...d,
      // Una sola cuota por alumno y mes: se actualiza, nunca se duplica.
      charges: [...d.charges.filter((c) => !(c.studentId === sid && c.period === per)), { studentId: sid, period: per, planId, amount: total }],
      payments: [...d.payments, { id: uid(), studentId: sid, period: per, date, amount: n, method, note }],
    }))
    toast(n < due ? `Pago parcial guardado. Saldo: ${money(due - n)}` : 'Pago registrado. Cuota al día.')
    onClose()
  }
  return (
    <Modal title="Registrar pago" onClose={onClose} footer={<Footer onClose={onClose} form="pay" label="Guardar pago" />}>
      <form id="pay" onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
        <Err msg={err} />
        {!studentId && <Field label="Buscar alumno" wide><input className="input" autoFocus placeholder="Escribí el nombre" value={q} onChange={(e) => { setQ(e.target.value); const m = db.students.filter((s) => s.status === 'activo' && !s.archived && e.target.value && norm(s.name).includes(norm(e.target.value))); if (m.length === 1) { setSid(m[0].id); setPlanPick(''); setAmount(null) } }} /></Field>}
        <Field label="Alumno" wide><select className="input" value={sid} onChange={(e) => { setSid(e.target.value); setPlanPick(''); setAmount(null); setErr('') }}><option value="">Seleccionar</option>{options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Cuota del mes"><select className="input" value={per} onChange={(e) => { setPer(e.target.value); setPlanPick(''); setAmount(null) }}>{periods.map((p) => <option key={p} value={p}>{periodLabel(p)}</option>)}</select></Field>
        <Field label="Plan"><select className="input" value={planId} disabled={!student || paid > 0} onChange={(e) => { setPlanPick(e.target.value); setAmount(null) }}><option value="">—</option>{db.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        {student && <div className="num grid grid-cols-3 gap-2 rounded-xl bg-soft p-3 text-center sm:col-span-2">{[['Cuota', total], ['Ya pagó', paid], ['Saldo', due]].map(([l, v]) => <div key={l}><p className="text-xs text-mute">{l}</p><p className="font-bold">{money(v as number)}</p></div>)}</div>}
        <Field label="Importe"><input className="input num" type="number" min="1" inputMode="numeric" value={value} onChange={(e) => { setAmount(e.target.value); setErr('') }} /></Field>
        <Field label="Fecha de pago"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Medio de pago"><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{db.settings.methods.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Nota (opcional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </form>
    </Modal>
  )
}

export function StudentForm({ student, onClose }: { student?: Student; onClose: () => void }) {
  const { db, update, toast, period } = useStore()
  const [f, setF] = useState<Student>(student ?? { id: uid(), name: '', phone: '', birth: '', joined: TODAY, status: 'activo', planId: db.plans[1]?.id ?? db.plans[0].id, customFee: null, notes: '', archived: false })
  const [err, setErr] = useState('')
  const set = (p: Partial<Student>) => { setF({ ...f, ...p }); setErr('') }
  const price = db.plans.find((p) => p.id === f.planId)?.price ?? 0
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = f.name.trim().replace(/\s+/g, ' ')
    if (name.split(' ').length < 2) return setErr('Ingresá nombre y apellido.')
    if (db.students.some((s) => s.id !== f.id && norm(s.name) === norm(name))) return setErr('Ya existe un alumno con ese nombre.')
    if (!student && !f.joined) return setErr('Ingresá la fecha de ingreso.')
    const next = { ...f, name }
    update((d) => {
      const paid = d.payments.some((p) => p.studentId === f.id && p.period === period)
      let charges = d.charges
      if (!paid) {
        charges = charges.filter((c) => !(c.studentId === f.id && c.period === period))
        if (next.status === 'activo' && next.joined.slice(0, 7) <= period) charges = [...charges, { studentId: f.id, period, planId: next.planId, amount: next.customFee ?? price }]
      }
      return { ...d, charges, students: student ? d.students.map((s) => (s.id === f.id ? next : s)) : [...d.students, next] }
    })
    toast(student ? 'Cambios guardados' : 'Alumno dado de alta'); onClose()
  }
  return (
    <Modal title={student ? 'Editar alumno' : 'Nuevo alumno'} onClose={onClose} footer={<Footer onClose={onClose} form="stu" label="Guardar" />}>
      <form id="stu" onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
        <Err msg={err} />
        <Field label="Nombre y apellido" wide><input className="input" autoFocus value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Teléfono"><input className="input" type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="Email (para su futura cuenta)"><input className="input" type="email" value={f.email ?? ''} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Fecha de nacimiento (opcional)"><input className="input" type="date" value={f.birth ?? ''} onChange={(e) => set({ birth: e.target.value })} /></Field>
        <Field label="Fecha de ingreso"><input className="input" type="date" value={f.joined} onChange={(e) => set({ joined: e.target.value })} /></Field>
        <Field label="Estado"><select className="input" value={f.status} onChange={(e) => set({ status: e.target.value as StudentStatus })}><option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="suspendido">Suspendido</option></select></Field>
        <Field label="Plan"><select className="input" value={f.planId} onChange={(e) => set({ planId: e.target.value })}>{db.plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.price)}</option>)}</select></Field>
        <Field label="Cuota especial (vacío = precio del plan)"><input className="input num" type="number" min="0" placeholder={String(price)} value={f.customFee ?? ''} onChange={(e) => set({ customFee: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
        <Field label="Observaciones" wide><textarea className="input" rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </form>
    </Modal>
  )
}

type Mov = { kind: 'ingreso'; item?: Income } | { kind: 'egreso'; item?: Expense }
export function MovementForm({ kind, item, onClose }: Mov & { onClose: () => void }) {
  const { db, update, toast } = useStore()
  const inc = kind === 'ingreso'
  const cats = inc ? db.settings.incomeCategories : db.settings.expenseCategories
  const [date, setDate] = useState(item?.date ?? TODAY)
  const [category, setCategory] = useState(item?.category ?? cats[0])
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [text, setText] = useState(item ? ('concept' in item ? item.concept : item.description) : '')
  const [method, setMethod] = useState(item && 'method' in item ? item.method : db.settings.methods[0])
  const [note, setNote] = useState(item && 'note' in item ? item.note : '')
  const [scope, setScope] = useState<Scope>(item && 'scope' in item ? item.scope : 'Gimnasio')
  const [err, setErr] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!(Number(amount) > 0)) return setErr('Ingresá un importe mayor a cero.')
    if (!date) return setErr('Ingresá la fecha.')
    if (inc && !text.trim()) return setErr('Ingresá el concepto.')
    const id = item?.id ?? uid()
    update((d) => inc
      ? { ...d, incomes: [...d.incomes.filter((x) => x.id !== id), { id, date, category, amount: Number(amount), concept: text.trim(), method, note }] }
      : { ...d, expenses: [...d.expenses.filter((x) => x.id !== id), { id, date, category, amount: Number(amount), description: text.trim(), scope }] })
    toast(item ? 'Registro actualizado' : inc ? 'Ingreso registrado' : 'Gasto registrado'); onClose()
  }
  return (
    <Modal title={`${item ? 'Editar' : 'Nuevo'} ${kind}`} onClose={onClose} footer={<Footer onClose={onClose} form="mov" label="Guardar" />}>
      <form id="mov" onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
        <Err msg={err} />
        <Field label="Importe"><input className="input num" autoFocus type="number" min="1" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value); setErr('') }} /></Field>
        <Field label="Fecha"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={inc ? 'Categoría' : 'Rubro'}><select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>
        {inc ? <Field label="Medio de pago"><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{db.settings.methods.map((m) => <option key={m}>{m}</option>)}</select></Field>
          : db.settings.splitPersonal && <Field label="Tipo"><select className="input" value={scope} onChange={(e) => setScope(e.target.value as Scope)}><option>Gimnasio</option><option>Personal</option></select></Field>}
        <Field label={inc ? 'Concepto' : 'Descripción (opcional)'} wide><input className="input" value={text} onChange={(e) => { setText(e.target.value); setErr('') }} /></Field>
        {inc && <Field label="Observaciones" wide><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
      </form>
    </Modal>
  )
}
