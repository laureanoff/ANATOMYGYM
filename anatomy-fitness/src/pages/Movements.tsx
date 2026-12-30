import { useState } from 'react'
import { Plus, Pencil, Trash2, Link2, FileSpreadsheet } from 'lucide-react'
import { useStore, allIncomes, payPeriod } from '../data/store'
import type { Income, Expense } from '../data/types'
import { fdate, money, norm, periodLabel } from '../lib/format'
import { Button, Card, Confirm, Empty, IconButton, PageHeader, SearchBox, Table, Tabs } from '../components/ui'
import { MovementForm } from '../components/forms'
import { toExcel } from '../lib/export'

const Total = ({ label, value }: { label: string; value: number }) => <div className="card p-4"><p className="text-mute">{label}</p><p className="display num mt-1 text-2xl font-extrabold">{money(value)}</p></div>
const sum = (a: { amount: number }[]) => a.reduce((t, x) => t + x.amount, 0)

export function Incomes() {
  const { db, period, update, toast } = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('Todos')
  const [form, setForm] = useState<Income | 'new' | null>(null)
  const [del, setDel] = useState<string | null>(null)
  const month = allIncomes(db).filter((i) => payPeriod(i) === period).sort((a, b) => b.date.localeCompare(a.date))
  const rows = month.filter((i) => (cat === 'Todos' || i.category === cat) && norm(i.concept).includes(norm(q)))
  return (
    <>
      <PageHeader title="Ingresos" sub={`Cobros de ${periodLabel(period).toLowerCase()}. Las cuotas se cargan solas desde Cuotas y pagos.`}>
        <Button variant="ghost" icon={FileSpreadsheet} onClick={async () => { if (await toExcel([{ title: 'Ingresos', head: ['Fecha', 'Concepto', 'Categoría', 'Medio', 'Importe'], rows: rows.map((r) => [fdate(r.date), r.concept, r.category, r.method, r.amount]) }], `ingresos-${period}`)) toast('Excel generado'); else toast('No se pudo descargar', 'error') }}>Exportar</Button>
        <Button icon={Plus} onClick={() => setForm('new')}>Nuevo ingreso</Button>
      </PageHeader>
      <div className="stagger grid gap-3 sm:grid-cols-3"><Total label="Total del mes" value={sum(month)} /><Total label="Por cuotas" value={sum(month.filter((i) => i.auto))} /><Total label="Otros ingresos" value={sum(month.filter((i) => !i.auto))} /></div>
      <div className="flex flex-wrap gap-3"><SearchBox value={q} onChange={setQ} placeholder="Buscar concepto o alumno" /><Tabs options={['Todos', 'Cuotas', ...db.settings.incomeCategories]} value={cat} onChange={setCat} /></div>
      <Card>
        <Table key={period} rows={rows} keyOf={(r) => r.id} empty={<Empty title="No hay ingresos" hint="Registrá un pago de cuota o un ingreso manual para este mes." />}
          cols={[
            { head: 'Concepto', primary: true, cell: (r) => <div><p className="font-semibold">{r.concept}</p>{r.note && <p className="text-xs text-mute">{r.note}</p>}</div> },
            { head: 'Fecha', cell: (r) => fdate(r.date) },
            { head: 'Categoría', cell: (r) => <span className="rounded-md bg-soft px-2 py-1 text-xs font-semibold">{r.category}</span> },
            { head: 'Medio', cell: (r) => r.method },
            { head: 'Importe', right: true, cell: (r) => <b>{money(r.amount)}</b> },
            { head: '', right: true, cell: (r) => r.auto ? <span className="inline-flex items-center gap-1 text-xs text-mute"><Link2 size={13} />Automático</span> : <span className="inline-flex"><IconButton icon={Pencil} label="Editar" onClick={() => setForm(db.incomes.find((i) => i.id === r.id)!)} /><IconButton icon={Trash2} label="Eliminar" onClick={() => setDel(r.id)} /></span> },
          ]} />
      </Card>
      {form && <MovementForm kind="ingreso" item={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {del && <Confirm title="Eliminar ingreso" text="Este registro se borra y no se puede recuperar." label="Eliminar" onClose={() => setDel(null)} onConfirm={() => { update((d) => ({ ...d, incomes: d.incomes.filter((i) => i.id !== del) })); toast('Ingreso eliminado') }} />}
    </>
  )
}

export function Expenses() {
  const { db, period, update, toast } = useStore()
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<'Todos' | 'Gimnasio' | 'Personal'>('Todos')
  const [form, setForm] = useState<Expense | 'new' | null>(null)
  const [del, setDel] = useState<string | null>(null)
  const split = db.settings.splitPersonal
  const month = db.expenses.filter((e) => payPeriod(e) === period).sort((a, b) => b.date.localeCompare(a.date))
  const rows = month.filter((e) => (!split || scope === 'Todos' || e.scope === scope) && norm(e.category + ' ' + e.description).includes(norm(q)))
  const byCat = Object.entries(rows.reduce<Record<string, number>>((a, e) => ({ ...a, [e.category]: (a[e.category] ?? 0) + e.amount }), {})).sort((a, b) => b[1] - a[1])
  return (
    <>
      <PageHeader title="Egresos" sub={`Gastos de ${periodLabel(period).toLowerCase()}`}>
        <Button variant="ghost" icon={FileSpreadsheet} onClick={async () => { if (await toExcel([{ title: 'Egresos', head: ['Fecha', 'Rubro', 'Descripción', 'Tipo', 'Importe'], rows: rows.map((r) => [fdate(r.date), r.category, r.description, r.scope, r.amount]) }], `egresos-${period}`)) toast('Excel generado'); else toast('No se pudo descargar', 'error') }}>Exportar</Button>
        <Button icon={Plus} onClick={() => setForm('new')}>Nuevo gasto</Button>
      </PageHeader>
      <div className={`grid gap-3 ${split ? 'sm:grid-cols-3' : ''}`}><Total label="Total del mes" value={sum(month)} />{split && <><Total label="Del gimnasio" value={sum(month.filter((e) => e.scope === 'Gimnasio'))} /><Total label="Personales" value={sum(month.filter((e) => e.scope === 'Personal'))} /></>}</div>
      <div className="flex flex-wrap gap-3"><SearchBox value={q} onChange={setQ} placeholder="Buscar rubro o descripción" />{split && <Tabs options={['Todos', 'Gimnasio', 'Personal'] as const} value={scope} onChange={setScope} />}</div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card>
          <Table key={period} rows={rows} keyOf={(r) => r.id} empty={<Empty title="No hay gastos cargados" hint="Los gastos que registres en este mes aparecen acá." />}
            cols={[
              { head: 'Rubro', primary: true, cell: (r) => <div><p className="font-semibold">{r.category}</p>{r.description && <p className="text-xs text-mute">{r.description}</p>}</div> },
              { head: 'Fecha', cell: (r) => fdate(r.date) },
              ...(split ? [{ head: 'Tipo', cell: (r: Expense) => <span className="rounded-md bg-soft px-2 py-1 text-xs font-semibold">{r.scope}</span> }] : []),
              { head: 'Importe', right: true, cell: (r) => <b>{money(r.amount)}</b> },
              { head: '', right: true, cell: (r) => <span className="inline-flex"><IconButton icon={Pencil} label="Editar" onClick={() => setForm(r)} /><IconButton icon={Trash2} label="Eliminar" onClick={() => setDel(r.id)} /></span> },
            ]} />
        </Card>
        <Card title="Por rubro" className="self-start">
          {byCat.length ? <ul className="space-y-3">{byCat.map(([c, v]) => <li key={c}><div className="flex justify-between gap-2"><span>{c}</span><b className="num">{money(v)}</b></div><div className="mt-1 h-1.5 rounded-full bg-soft"><div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${(v / byCat[0][1]) * 100}%` }} /></div></li>)}</ul> : <p className="text-mute">Sin datos.</p>}
        </Card>
      </div>
      {form && <MovementForm kind="egreso" item={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {del && <Confirm title="Eliminar gasto" text="Este registro se borra y no se puede recuperar." label="Eliminar" onClose={() => setDel(null)} onConfirm={() => { update((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== del) })); toast('Gasto eliminado') }} />}
    </>
  )
}
