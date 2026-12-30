import { useState } from 'react'
import { RefreshCw, FileSpreadsheet, Trash2, History } from 'lucide-react'
import { useStore, feeRows, monthStats, type FeeRow } from '../data/store'
import { fdate, money, norm, periodLabel } from '../lib/format'
import { Avatar, Badge, Button, Card, Confirm, Empty, IconButton, Modal, PageHeader, SearchBox, Table, Tabs } from '../components/ui'
import { PaymentForm } from '../components/forms'
import { toExcel } from '../lib/export'

const FILTERS = ['Todos', 'Pendiente', 'Pago parcial', 'Pagado'] as const

export default function Fees() {
  const { db, period, update, toast } = useStore()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos')
  const [paying, setPaying] = useState<string | null>(null)
  const [detail, setDetail] = useState<FeeRow | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const all = feeRows(db, period), m = monthStats(db, period)
  const rows = all.filter((r) => (filter === 'Todos' || r.state === filter) && norm(r.name).includes(norm(q)))
  const plan = (id: string) => db.plans.find((p) => p.id === id)?.name ?? ''
  const missing = db.students.filter((s) => s.status === 'activo' && !s.archived && s.joined.slice(0, 7) <= period && !all.some((r) => r.studentId === s.id))
  const generate = () => {
    update((d) => ({ ...d, charges: [...d.charges, ...missing.map((s) => ({ studentId: s.id, period, planId: s.planId, amount: s.customFee ?? d.plans.find((p) => p.id === s.planId)?.price ?? 0 }))] }))
    toast(`${missing.length} cuotas generadas`)
  }
  const payments = detail ? db.payments.filter((p) => p.studentId === detail.studentId && p.period === period) : []

  return (
    <>
      <PageHeader title="Cuotas y pagos" sub={`Estado de cada alumno en ${periodLabel(period).toLowerCase()}`}>
        {missing.length > 0 && <Button variant="ghost" icon={RefreshCw} onClick={generate}>Generar {missing.length} cuotas</Button>}
        <Button variant="ghost" icon={FileSpreadsheet} onClick={async () => { if (await toExcel([{ title: 'Cuotas', head: ['Alumno', 'Plan', 'Cuota', 'Pagado', 'Saldo', 'Estado', 'Último pago'], rows: all.map((r) => [r.name, plan(r.planId), r.amount, r.paid, r.due, r.state, fdate(r.lastDate)]) }], `cuotas-${period}`)) toast('Excel generado'); else toast('No se pudo descargar', 'error') }}>Exportar</Button>
      </PageHeader>

      <div className="stagger grid gap-3 sm:grid-cols-3">
        {[['Cobrado', m.collected, `${m.paid} al día`, 'text-ok'], ['Por cobrar', m.pendingAmount, `${m.unpaid} sin pagar · ${m.partial} parciales`, 'text-brand'], ['Total del mes', m.charged, `${m.students} cuotas`, 'text-mute']].map(([l, v, s, t]) => (
          <div key={l as string} className="card p-4"><p className="text-mute">{l}</p><p className="display num mt-1 text-2xl font-extrabold">{money(v as number)}</p><p className={`text-xs font-semibold ${t}`}>{s}</p></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3"><SearchBox value={q} onChange={setQ} placeholder="Buscar alumno" /><Tabs options={FILTERS} value={filter} onChange={setFilter} /></div>
      <Card>
        <Table key={period} rows={rows} keyOf={(r) => r.studentId} pageSize={15}
          empty={<Empty title={all.length ? 'Sin resultados' : 'Este mes todavía no tiene cuotas'} hint={all.length ? 'Cambiá el filtro o la búsqueda.' : 'Generá las cuotas de los alumnos activos para empezar a cobrar.'}>{!all.length && missing.length > 0 && <Button onClick={generate}>Generar cuotas del mes</Button>}</Empty>}
          cols={[
            { head: 'Alumno', primary: true, cell: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} /><span className="font-semibold">{r.name}</span></div> },
            { head: 'Plan', cell: (r) => plan(r.planId) },
            { head: 'Cuota', right: true, cell: (r) => money(r.amount) },
            { head: 'Pagado', right: true, cell: (r) => money(r.paid) },
            { head: 'Saldo', right: true, cell: (r) => <b className={r.due ? 'text-brand' : 'text-mute'}>{money(r.due)}</b> },
            { head: 'Medio', cell: (r) => r.methods.join(' + ') || '—' },
            { head: 'Estado', cell: (r) => <Badge value={r.state} /> },
            { head: '', right: true, cell: (r) => <div className="flex items-center justify-end gap-1"><IconButton icon={History} label="Ver pagos del mes" onClick={() => setDetail(r)} />{r.due > 0 && <Button variant="ghost" onClick={() => setPaying(r.studentId)}>Cobrar</Button>}</div> },
          ]} />
      </Card>

      {paying && <PaymentForm studentId={paying} onClose={() => setPaying(null)} />}
      {detail && !removing && (
        <Modal title={`${detail.name} · ${periodLabel(period)}`} onClose={() => setDetail(null)}>
          {payments.length ? <ul className="divide-y divide-line">{payments.map((p) => <li key={p.id} className="flex items-center gap-3 py-2.5"><div><b className="num">{money(p.amount)}</b><p className="text-xs text-mute">{fdate(p.date)} · {p.method}{p.note && ` · ${p.note}`}</p></div><span className="ml-auto"><IconButton icon={Trash2} label="Anular pago" onClick={() => setRemoving(p.id)} /></span></li>)}</ul> : <p className="text-mute">Sin pagos registrados en este mes.</p>}
        </Modal>
      )}
      {removing && <Confirm title="Anular pago" text="El pago se elimina y el saldo de la cuota se vuelve a calcular. También deja de figurar en Ingresos." label="Anular pago" onClose={() => setRemoving(null)}
        onConfirm={() => { update((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== removing) })); setDetail(null); toast('Pago anulado') }} />}
    </>
  )
}
