import { useState } from 'react'
import { UserPlus, Pencil, Archive, ArchiveRestore, Phone } from 'lucide-react'
import { useStore, feeRows } from '../data/store'
import type { Student } from '../data/types'
import { fdate, money, norm, periodLabel } from '../lib/format'
import { Avatar, Badge, Button, Card, Confirm, Empty, Modal, PageHeader, SearchBox, Table, Tabs } from '../components/ui'
import { StudentForm, PaymentForm } from '../components/forms'

const FILTERS = ['todos', 'activo', 'inactivo', 'suspendido', 'archivados'] as const

export default function Students() {
  const { db, period, update, toast } = useStore()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('activo')
  const [editing, setEditing] = useState<Student | 'new' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [paying, setPaying] = useState(false)
  const fees = new Map(feeRows(db, period).map((r) => [r.studentId, r]))
  const plan = (id: string) => db.plans.find((p) => p.id === id)
  const rows = db.students
    .filter((s) => (filter === 'archivados' ? s.archived : !s.archived && (filter === 'todos' || s.status === filter)))
    .filter((s) => norm(s.name + ' ' + s.phone).includes(norm(q)))
    .sort((a, b) => a.name.localeCompare(b.name))
  const sel = db.students.find((s) => s.id === openId)
  const history = sel ? db.charges.filter((c) => c.studentId === sel.id).sort((a, b) => b.period.localeCompare(a.period)) : []

  return (
    <>
      <PageHeader title="Alumnos" sub={`${db.students.filter((s) => !s.archived && s.status === 'activo').length} activos · cuota de ${periodLabel(period).toLowerCase()}`}>
        <Button icon={UserPlus} onClick={() => setEditing('new')}>Nuevo alumno</Button>
      </PageHeader>
      <div className="flex flex-wrap gap-3"><SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o teléfono" /><Tabs options={FILTERS} value={filter} onChange={setFilter} /></div>
      <Card>
        <Table rows={rows} keyOf={(s) => s.id} onRow={(s) => setOpenId(s.id)}
          empty={<Empty title="No hay alumnos para mostrar" hint="Probá con otro nombre o cambiá el filtro." />}
          cols={[
            { head: 'Alumno', primary: true, cell: (s) => <div className="flex items-center gap-3"><Avatar name={s.name} /><div><p className="font-semibold">{s.name}</p><p className="text-xs font-normal text-mute">{s.phone}</p></div></div> },
            { head: 'Plan', cell: (s) => plan(s.planId)?.name },
            { head: 'Cuota', right: true, cell: (s) => money(s.customFee ?? plan(s.planId)?.price ?? 0) },
            { head: 'Ingreso', cell: (s) => fdate(s.joined) },
            { head: 'Estado', cell: (s) => <Badge value={s.status} /> },
            { head: 'Cuota del mes', cell: (s) => (fees.get(s.id) ? <Badge value={fees.get(s.id)!.state} /> : <span className="text-mute">Sin cuota</span>) },
          ]} />
      </Card>

      {sel && !editing && !paying && (
        <Modal title="Ficha del alumno" onClose={() => setOpenId(null)} footer={<>
          <Button variant="ghost" icon={sel.archived ? ArchiveRestore : Archive} onClick={() => sel.archived ? (update((d) => ({ ...d, students: d.students.map((s) => s.id === sel.id ? { ...s, archived: false } : s) })), toast('Alumno restaurado')) : setArchiving(true)}>{sel.archived ? 'Restaurar' : 'Archivar'}</Button>
          <Button variant="ghost" icon={Pencil} onClick={() => setEditing(sel)}>Editar</Button>
          {!sel.archived && <Button onClick={() => setPaying(true)}>Registrar pago</Button>}
        </>}>
          <div className="flex items-center gap-3"><Avatar name={sel.name} /><div className="min-w-0"><p className="display text-lg font-bold">{sel.name}</p><p className="flex items-center gap-1.5 text-mute"><Phone size={13} />{sel.phone || 'Sin teléfono'}</p></div><span className="ml-auto"><Badge value={sel.status} /></span></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-soft p-4">
            {[['Plan', plan(sel.planId)?.name], ['Cuota', money(sel.customFee ?? plan(sel.planId)?.price ?? 0)], ['Ingreso', fdate(sel.joined)], ['Nacimiento', fdate(sel.birth)]].map(([l, v]) => <div key={l as string}><dt className="text-xs text-mute">{l}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
          {sel.notes && <p className="mt-3 rounded-xl border border-line p-3">{sel.notes}</p>}
          <h3 className="display mb-1 mt-5 font-bold">Rutinas asignadas</h3>
          {db.routines.some((r) => r.studentIds.includes(sel.id)) ? <div className="flex flex-wrap gap-2">{db.routines.filter((r) => r.studentIds.includes(sel.id)).map((r) => <a key={r.id} href="#rutinas" className="chip">{r.name}</a>)}</div> : <p className="text-mute">Sin rutina asignada. Asignala desde Rutinas.</p>}
          <h3 className="display mb-1 mt-5 font-bold">Historial de pagos</h3>
          {history.length ? <ul className="divide-y divide-line">{history.map((c) => {
            const ps = db.payments.filter((p) => p.studentId === sel.id && p.period === c.period)
            const paid = ps.reduce((a, p) => a + p.amount, 0)
            return <li key={c.period} className="py-2.5"><div className="flex items-center justify-between gap-2"><b>{periodLabel(c.period)}</b><span className="num ml-auto text-mute">{money(paid)} de {money(c.amount)}</span><Badge value={paid >= c.amount ? 'Pagado' : paid ? 'Pago parcial' : 'Pendiente'} /></div>{ps.map((p) => <p key={p.id} className="num mt-1 text-xs text-mute">{fdate(p.date)} · {p.method} · {money(p.amount)}{p.note && ` · ${p.note}`}</p>)}</li>
          })}</ul> : <p className="text-mute">Todavía no tiene cuotas registradas.</p>}
        </Modal>
      )}
      {editing && <StudentForm student={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {paying && sel && <PaymentForm studentId={sel.id} onClose={() => setPaying(false)} />}
      {archiving && sel && <Confirm title="Archivar alumno" text={`${sel.name} deja de aparecer en las listas y no genera cuotas nuevas. Su historial de pagos se conserva.`} label="Archivar" onClose={() => setArchiving(false)}
        onConfirm={() => { update((d) => ({ ...d, students: d.students.map((s) => s.id === sel.id ? { ...s, archived: true, status: 'inactivo' } : s) })); setOpenId(null); toast('Alumno archivado') }} />}
    </>
  )
}
