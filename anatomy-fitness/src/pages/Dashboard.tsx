import { Users, ArrowDownLeft, ArrowUpRight, Scale, Clock3, UserPlus, type LucideIcon } from 'lucide-react'
import { useStore, monthStats, countedExpenses, payPeriod } from '../data/store'
import { MONTHS, money, fdate, periodLabel, periodOf, shiftPeriod } from '../lib/format'
import { Card, CountUp } from '../components/ui'
import { Bars, Donut, Legend } from '../components/charts'
import logo from '../assets/logo.png'

export default function Dashboard({ go }: { go: (id: string) => void }) {
  const { db, period, setPeriod } = useStore()
  const m = monthStats(db, period), prev = monthStats(db, shiftPeriod(period, -1))
  const active = db.students.filter((s) => s.status === 'activo' && !s.archived).length
  const year = period.slice(0, 4)
  const data = MONTHS.map((n, i) => { const p = `${year}-${String(i + 1).padStart(2, '0')}`; const s = monthStats(db, p); return { label: n.slice(0, 3), period: p, income: s.income, expense: s.expense } })
  const series = [{ key: 'income', name: 'Ingresos', color: 'var(--brand)' }, { key: 'expense', name: 'Egresos', color: 'var(--chart-b)' }]

  const delta = (a: number, b: number, goodUp = true) => {
    if (!b) return <span className="text-mute">Sin mes anterior</span>
    const d = ((a - b) / Math.abs(b)) * 100
    return <span className={d === 0 ? 'text-mute' : (d > 0) === goodUp ? 'text-ok' : 'text-brand'}>{d > 0 ? '↑' : d < 0 ? '↓' : ''} {Math.abs(d).toFixed(0)}% <span className="text-mute">vs. mes anterior</span></span>
  }
  const Kpi = ({ label, value, icon: Icon, foot, to, fmt = money, i }: { label: string; value: number; icon: LucideIcon; foot: React.ReactNode; to: string; fmt?: (n: number) => string; i: number }) => (
    <button type="button" onClick={() => go(to)} className="card lift rise min-w-0 p-4 text-left" style={{ animationDelay: `${i * 45}ms` }}>
      <div className="flex items-center justify-between gap-2 text-mute"><span className="text-[13px] font-medium">{label}</span><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Icon size={16} /></span></div>
      <p className="display num mt-2 text-[22px] font-extrabold sm:text-[26px]"><CountUp value={value} format={fmt} /></p>
      <p className="mt-1 text-xs font-semibold">{foot}</p>
    </button>
  )

  const activity = [
    ...db.payments.filter((p) => payPeriod(p) === period).map((p) => ({ id: p.id, date: p.date, icon: ArrowDownLeft, title: db.students.find((s) => s.id === p.studentId)?.name ?? '', sub: `Pago · ${p.method}`, value: '+' + money(p.amount), tone: 'text-ok' })),
    ...db.students.filter((s) => periodOf(s.joined) === period).map((s) => ({ id: s.id, date: s.joined, icon: UserPlus, title: s.name, sub: 'Nuevo alumno', value: '', tone: '' })),
    ...countedExpenses(db).filter((e) => payPeriod(e) === period).map((e) => ({ id: e.id, date: e.date, icon: ArrowUpRight, title: e.category, sub: 'Gasto cargado', value: '−' + money(e.amount), tone: 'text-brand' })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 7)

  const states = [{ name: 'Al día', value: m.paid, color: 'var(--ok)' }, { name: 'Pago parcial', value: m.partial, color: '#e19a2b' }, { name: 'Pendientes', value: m.unpaid, color: 'var(--brand)' }]

  return (
    <>
      <section className="carbon rise relative overflow-hidden rounded-3xl border border-white/10 text-white shadow-[0_30px_60px_-30px_var(--glow)]">
        <span aria-hidden className="slab slab-red" /><span aria-hidden className="slab slab-white hidden sm:block" /><span aria-hidden className="sweep" />
        <img src={db.settings.logo || logo} alt="" className="floaty absolute right-8 top-7 hidden h-40 w-40 rounded-3xl bg-white p-2 shadow-2xl md:block" />
        <div className="relative p-5 sm:p-8">
          <p className="flex items-center gap-2 text-white/70"><i className="live" />Hola, {db.settings.teacher}. Así viene {periodLabel(period).toLowerCase()}.</p>
          <p className="mt-5 text-xs font-semibold text-white/50">Resultado neto del mes</p>
          <h1 className="display num text-4xl font-black sm:text-6xl"><CountUp value={m.net} format={money} /></h1>
          <dl className="num mt-4 flex flex-wrap gap-2">{[['Alumnos', String(m.students)], ['Ingresos', money(m.income)], ['Gastos', money(m.expense)]].map(([l, v]) => <div key={l} className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 backdrop-blur"><dt className="text-[11px] text-white/50">{l}</dt><dd className="font-bold">{v}</dd></div>)}</dl>
        </div>
        <div aria-hidden className="relative overflow-hidden border-t border-white/10 bg-black/40 py-2">
          <div className="marquee display text-xs font-extrabold uppercase tracking-[.3em] text-white/35">{[0, 1].map((k) => <span key={k} className="whitespace-nowrap">{Array.from({ length: 4 }, () => `${db.settings.gymName} ◆ Fuerza ◆ Constancia ◆ `).join('')}</span>)}</div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
        <Kpi i={0} label="Alumnos activos" value={active} fmt={(n) => String(Math.round(n))} icon={Users} to="alumnos" foot={<span className="text-mute">{m.students} con cuota este mes</span>} />
        <Kpi i={1} label="Ingresos del mes" value={m.income} icon={ArrowDownLeft} to="ingresos" foot={delta(m.income, prev.income)} />
        <Kpi i={2} label="Egresos del mes" value={m.expense} icon={ArrowUpRight} to="egresos" foot={delta(m.expense, prev.expense, false)} />
        <Kpi i={3} label="Resultado neto" value={m.net} icon={Scale} to="estadisticas" foot={delta(m.net, prev.net)} />
        <Kpi i={4} label="Cuotas pendientes" value={m.pendingCount} fmt={(n) => String(Math.round(n))} icon={Clock3} to="cuotas" foot={<span className="text-brand">{money(m.pendingAmount)} por cobrar</span>} />
        <button type="button" onClick={() => go('cuotas')} className="card lift min-w-0 p-4 text-left">
          <span className="text-[13px] font-medium text-mute">Cobranza</span>
          <p className="display num mt-2 text-[22px] font-extrabold sm:text-[26px]"><CountUp value={m.rate} format={(n) => `${n.toFixed(0)}%`} /></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${m.rate}%` }} /></div>
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title={`Ingresos y egresos ${year}`} action={<Legend series={series} />} className="xl:col-span-2">
          <Bars data={data} series={series} onPick={setPeriod} height={320} />
          <p className="mt-2 text-xs text-mute">Tocá un mes para ver su detalle.</p>
        </Card>
        <Card title="Estado de cuotas">
          <Donut data={states} center={String(m.students)} sub="alumnos" format={(v) => String(v)} />
        </Card>
      </div>

      <Card title="Actividad reciente">
        {activity.length ? (
          <ul className="grid gap-x-8 md:grid-cols-2">
            {activity.map((a) => <li key={a.id} className="flex items-center gap-3 border-b border-line py-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft"><a.icon size={16} /></span><div className="min-w-0"><p className="truncate font-semibold">{a.title}</p><p className="text-xs text-mute">{a.sub} · {fdate(a.date)}</p></div><b className={`num ml-auto whitespace-nowrap ${a.tone}`}>{a.value}</b></li>)}
          </ul>
        ) : <p className="py-6 text-center text-mute">Todavía no hay movimientos en este mes.</p>}
      </Card>
    </>
  )
}
