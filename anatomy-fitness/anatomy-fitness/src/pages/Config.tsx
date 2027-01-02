import { useEffect, useState } from 'react'
import { Plus, Trash2, Upload, RotateCcw, X, KeyRound, LogOut } from 'lucide-react'
import { useStore } from '../data/store'
import type { Settings } from '../data/types'
import { uid, REMOTE } from '../lib/format'
import { local, MIN_PASSWORD } from '../lib/auth'
import { Importer } from '../components/Importer'
import { Button, Card, Confirm, Field, IconButton, PageHeader } from '../components/ui'

type ListKey = 'methods' | 'expenseCategories' | 'incomeCategories'

export default function Config() {
  const { db, update, toast, reset, period } = useStore()
  const [s, setS] = useState(db.settings)
  const [plans, setPlans] = useState(db.plans)
  useEffect(() => { setS(db.settings); setPlans(db.plans) }, [JSON.stringify(db.settings), JSON.stringify(db.plans)])
  const [asking, setAsking] = useState(false)
  const set = (p: Partial<Settings>) => setS({ ...s, ...p })
  const inUse = (id: string) => db.students.some((x) => x.planId === id) || db.charges.some((c) => c.planId === id)

  const save = () => {
    if (!s.gymName.trim() || plans.some((p) => !p.name.trim() || !(p.price > 0))) return toast('Completá el nombre y el precio de cada plan', 'error')
    if (!s.methods.length || !s.expenseCategories.length || !s.incomeCategories.length) return toast('Cada lista necesita al menos una opción', 'error')
    update((d) => ({
      ...d, settings: s, plans,
      // Los precios nuevos se aplican a las cuotas del mes visible que todavía no tienen pagos.
      charges: d.charges.map((c) => {
        const plan = plans.find((p) => p.id === c.planId), old = d.plans.find((p) => p.id === c.planId), st = d.students.find((x) => x.id === c.studentId)
        const open = c.period === period && !d.payments.some((p) => p.studentId === c.studentId && p.period === period)
        return open && plan && plan.price !== old?.price && st?.customFee == null ? { ...c, amount: plan.price } : c
      }),
    }))
    toast('Configuración guardada')
  }
  const logoFile = (f?: File) => {
    if (!f) return
    if (f.size > 600_000) return toast('El logo debe pesar menos de 600 KB', 'error')
    const r = new FileReader(); r.onload = () => set({ logo: String(r.result) }); r.readAsDataURL(f)
  }
  const Toggle = ({ k, label, hint }: { k: 'splitPersonal' | 'includePersonal'; label: string; hint: string }) => (
    <button type="button" role="switch" aria-checked={s[k]} onClick={() => set({ [k]: !s[k] })} className="flex w-full items-center gap-4 py-2.5 text-left">
      <span className="min-w-0"><span className="block font-semibold">{label}</span><span className="block text-mute">{hint}</span></span>
      <span className={`ml-auto h-6 w-11 shrink-0 rounded-full p-0.5 transition ${s[k] ? 'bg-brand' : 'bg-line'}`}><span className={`block h-5 w-5 rounded-full bg-white shadow transition ${s[k] ? 'translate-x-5' : ''}`} /></span>
    </button>
  )

  return (
    <>
      <PageHeader title="Configuración" sub="Datos del gimnasio, planes y preferencias"><Button onClick={save}>Guardar cambios</Button></PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Gimnasio">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Nombre del gimnasio" wide><input className="input" value={s.gymName} onChange={(e) => set({ gymName: e.target.value })} /></Field>
            <Field label="Nombre de la profesora"><input className="input" value={s.teacher} onChange={(e) => set({ teacher: e.target.value })} /></Field>
            <Field label="Teléfono"><input className="input" value={s.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
            <Field label="Dirección" wide><input className="input" value={s.address} onChange={(e) => set({ address: e.target.value })} /></Field>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 font-semibold hover:bg-soft sm:col-span-2"><Upload size={16} />{s.logo ? 'Logo nuevo cargado' : 'Cambiar logo'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => logoFile(e.target.files?.[0])} /></label>
          </div>
        </Card>
        <Card title="Planes y precios" action={<Button variant="ghost" icon={Plus} onClick={() => setPlans([...plans, { id: uid(), name: '', price: 0 }])}>Plan</Button>}>
          <ul className="space-y-2">{plans.map((p, i) => <li key={p.id} className="flex items-center gap-2">
            <input aria-label="Nombre del plan" className="input min-w-0 flex-1" value={p.name} onChange={(e) => setPlans(plans.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input aria-label="Precio" type="number" className="input num !w-32" value={p.price || ''} onChange={(e) => setPlans(plans.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
            <IconButton icon={Trash2} label="Quitar plan" onClick={() => inUse(p.id) ? toast('Ese plan tiene alumnos o historial', 'error') : setPlans(plans.filter((x) => x.id !== p.id))} />
          </li>)}</ul>
        </Card>
        {([['methods', 'Medios de pago'], ['expenseCategories', 'Categorías de gastos'], ['incomeCategories', 'Categorías de ingresos']] as [ListKey, string][]).map(([k, title]) => <Card key={k} title={title}><Chips items={s[k]} onChange={(v) => set({ [k]: v })} /></Card>)}
        <Security />
        <Importer />
        <Card title="Preferencias">
          <Toggle k="splitPersonal" label="Separar gastos personales" hint="Permite marcar cada gasto como del gimnasio o personal." />
          <Toggle k="includePersonal" label="Restar gastos personales del resultado" hint="Apagado, el resultado neto solo descuenta gastos del gimnasio." />
          {!REMOTE && <div className="mt-3 border-t border-line pt-3"><Button variant="ghost" icon={RotateCcw} onClick={() => setAsking(true)}>Restablecer datos de demostración</Button></div>}
        </Card>
      </div>
      {asking && <Confirm title="Restablecer demostración" text="Se pierden los cambios que hiciste en esta demo y vuelven los datos de ejemplo." label="Restablecer" onClose={() => setAsking(false)} onConfirm={() => { reset(); location.reload() }} />}
    </>
  )
}

function Chips({ items, onChange }: { items: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('')
  const add = (e: React.FormEvent) => { e.preventDefault(); const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV('') }
  return (
    <>
      <div className="flex flex-wrap gap-2">{items.map((i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-soft py-1 pl-3 pr-1.5 font-medium">{i}<button type="button" aria-label={`Quitar ${i}`} className="rounded-full p-0.5 hover:bg-line" onClick={() => onChange(items.filter((x) => x !== i))}><X size={13} /></button></span>)}</div>
      <form onSubmit={add} className="mt-3 flex gap-2"><input className="input" aria-label="Agregar opción" placeholder="Agregar opción" value={v} onChange={(e) => setV(e.target.value)} /><Button variant="ghost" type="submit">Agregar</Button></form>
    </>
  )
}

function Security() {
  const { changePassword, signOut, toast } = useStore()
  const empty = { old: '', next: '', again: '' }
  const [f, setF] = useState(empty)
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (f.next !== f.again) return setError('Las contraseñas nuevas no coinciden.')
    setBusy(true)
    const problem = await changePassword(f.old, f.next).catch(() => 'No se pudo cambiar la contraseña.')
    setBusy(false)
    if (problem) return setError(problem)
    setF(empty); toast('Contraseña cambiada')
  }
  const input = (k: keyof typeof empty, label: string, auto: string) => <Field label={label}><input className="input" type="password" required autoComplete={auto} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  return (
    <Card title="Acceso y contraseña" action={<Button variant="ghost" icon={LogOut} onClick={signOut}>Cerrar sesión</Button>}>
      <p className="mb-3 text-mute">Usuario: <b className="text-ink">PROFE</b> o <b className="text-ink">ADMIN</b>.</p>
      {!REMOTE && local.isDefault() && <p className="mb-3 rounded-lg bg-brand-soft px-3 py-2 font-medium text-brand">Estás usando la contraseña inicial. Cambiala.</p>}
      <form onSubmit={submit} className="space-y-3">
        {input('old', 'Contraseña actual', 'current-password')}
        {input('next', `Contraseña nueva (mínimo ${MIN_PASSWORD})`, 'new-password')}
        {input('again', 'Repetir contraseña nueva', 'new-password')}
        {error && <p role="alert" className="font-medium text-brand">{error}</p>}
        <Button type="submit" icon={KeyRound} disabled={busy}>{busy ? 'Cambiando…' : 'Cambiar contraseña'}</Button>
      </form>
      {!REMOTE && <p className="mt-3 text-xs text-mute">Mientras no esté conectada la base de datos, la contraseña vale solo para este navegador y no protege como un servidor.</p>}
    </Card>
  )
}
