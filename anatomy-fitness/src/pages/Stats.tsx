import { FileSpreadsheet, FileText } from 'lucide-react'
import { useStore, monthStats, allIncomes, countedExpenses, payPeriod } from '../data/store'
import { MONTHS, money, periodLabel } from '../lib/format'
import { Button, Card, PageHeader } from '../components/ui'
import { Bars, Donut, Legend, Trend } from '../components/charts'
import { toExcel, toPdf, type Sheet } from '../lib/export'

export default function Stats() {
  const { db, period, toast } = useStore()
  const year = period.slice(0, 4), last = String(+year - 1), upTo = +period.slice(5)
  const months = MONTHS.map((n, i) => { const mm = String(i + 1).padStart(2, '0'); const a = monthStats(db, `${year}-${mm}`), b = monthStats(db, `${last}-${mm}`); return { label: n.slice(0, 3), name: n, ...a, prevIncome: b.income } }).slice(0, upTo)
  const withData = months.filter((m) => m.income || m.expense)
  const tot = (k: 'income' | 'expense' | 'net') => withData.reduce((a, m) => a + m[k], 0)
  const hasPrev = months.some((m) => m.prevIncome > 0)
  const prevTotal = months.reduce((a, m) => a + m.prevIncome, 0)
  const growth = prevTotal ? (tot('income') / prevTotal - 1) * 100 : 0
  const inYear = (p: string) => p >= `${year}-01` && p <= period
  const incomes = allIncomes(db).filter((i) => inYear(payPeriod(i)))
  const colors = ['var(--brand)', 'var(--chart-b)', '#8e8e98', '#e19a2b', '#c9c9d1']
  const methods = [...new Set(incomes.map((i) => i.method))].map((name, i) => ({ name, value: incomes.filter((x) => x.method === name).reduce((a, x) => a + x.amount, 0), color: colors[i % 5] }))
  const cats = Object.entries(countedExpenses(db).filter((e) => inYear(payPeriod(e))).reduce<Record<string, number>>((a, e) => ({ ...a, [e.category]: (a[e.category] ?? 0) + e.amount }), {})).sort((a, b) => b[1] - a[1])
  const methodTotal = methods.reduce((a, x) => a + x.value, 0)
  const range = `Enero a ${MONTHS[upTo - 1].toLowerCase()} ${year}`
  const report = (): Sheet[] => [
    { title: 'Mensual', head: ['Mes', 'Alumnos', 'Ingresos', 'Egresos', 'Neto', 'Cuota promedio'], rows: months.map((m) => [m.name, m.students, m.income, m.expense, m.net, Math.round(m.avgFee)]) },
    { title: 'Gastos por rubro', head: ['Rubro', 'Importe'], rows: cats },
    { title: 'Medios de pago', head: ['Medio', 'Importe'], rows: methods.map((m) => [m.name, m.value]) },
  ]
  const exp = async (p: Promise<boolean>) => (await p) ? toast('Reporte generado') : toast('No se pudo descargar', 'error')
  const current = months[months.length - 1]
  const mainSeries = [{ key: 'income', name: 'Ingresos', color: 'var(--brand)' }, { key: 'expense', name: 'Egresos', color: 'var(--chart-b)' }]
  const yoy = [{ key: 'income', name: year, color: 'var(--brand)' }, { key: 'prevIncome', name: last, color: '#8e8e98' }]

  return (
    <>
      <PageHeader title="Estadísticas" sub={range}>
        <Button variant="ghost" icon={FileSpreadsheet} onClick={() => exp(toExcel(report(), `reporte-${period}`))}>Excel</Button>
        <Button variant="ghost" icon={FileText} onClick={() => exp(toPdf(report(), `${db.settings.gymName} · ${range}`, `reporte-${period}`))}>PDF</Button>
      </PageHeader>
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Ingresos acumulados', money(tot('income'))], ['Egresos acumulados', money(tot('expense'))], ['Resultado acumulado', money(tot('net'))], [`Alumnos en ${MONTHS[upTo - 1].toLowerCase()}`, String(current.students)], ['Cuota promedio', money(current.avgFee)]].map(([l, v]) => <div key={l} className="card p-4"><p className="text-xs text-mute">{l}</p><p className="display num mt-1 text-lg font-extrabold sm:text-xl">{v}</p></div>)}
      </div>
      <Card title="Comparación mensual" action={<Legend series={mainSeries} />}><Bars data={months} series={mainSeries} /></Card>
      <Card title="Ingresos frente al año anterior" action={<Legend series={yoy} />}>
        {hasPrev ? <><p className="mb-2 text-mute">{range}: <b className={growth >= 0 ? 'text-ok' : 'text-brand'}>{growth >= 0 ? '+' : ''}{growth.toFixed(0)}%</b> respecto del mismo período de {last}.</p><Trend data={months} series={yoy} /></> : <p className="py-10 text-center text-mute">No hay datos de {last} para comparar {periodLabel(period).toLowerCase()}.</p>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Medios de pago"><Donut data={methods} center={methodTotal ? `${Math.round((Math.max(...methods.map((m) => m.value)) / methodTotal) * 100)}%` : '—'} sub={[...methods].sort((a, b) => b.value - a.value)[0]?.name ?? 'sin datos'} /></Card>
        <Card title="Gastos por categoría" className="lg:col-span-2">
          <ul className="space-y-3">{cats.map(([c, v]) => <li key={c} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3"><span className="truncate">{c}</span><div className="h-2.5 rounded-full bg-soft"><div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${(v / cats[0][1]) * 100}%` }} /></div><b className="num">{money(v)}</b></li>)}</ul>
          {!cats.length && <p className="text-mute">Sin gastos en el período.</p>}
        </Card>
      </div>
    </>
  )
}
