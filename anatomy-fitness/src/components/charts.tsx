import { ResponsiveContainer, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts'
import { money, short } from '../lib/format'

const axis = { fontSize: 11, fill: 'var(--mute)' }
const tip = { contentStyle: { background: 'var(--solid)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12, boxShadow: '0 10px 30px -12px rgb(0 0 0 / .3)' }, labelStyle: { fontWeight: 700, color: 'var(--ink)' }, itemStyle: { color: 'var(--ink)' }, formatter: (v: number) => money(v) }

export interface Series { key: string; name: string; color: string }
export const Legend = ({ series }: { series: { name: string; color: string }[] }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />{s.name}</span>)}</div>
)
export function Bars({ data, series, height = 270, onPick }: { data: any[]; series: Series[]; height?: number; onPick?: (period: string) => void }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -6, right: 4 }} barGap={3} onClick={(e: any) => onPick && e?.activePayload && onPick(e.activePayload[0].payload.period)}>
        <defs>{series.map((s) => <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} /><stop offset="100%" stopColor={s.color} stopOpacity={0.35} /></linearGradient>)}</defs>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={short} width={62} />
        <Tooltip {...tip} cursor={{ fill: 'var(--soft)' }} />
        {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={`url(#g-${s.key})`} radius={[5, 5, 0, 0]} maxBarSize={18} />)}
      </BarChart>
    </ResponsiveContainer>
  )
}
export function Trend({ data, series, height = 250 }: { data: any[]; series: Series[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -6, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={short} width={62} />
        <Tooltip {...tip} />
        {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} fill={s.color} fillOpacity={i ? 0 : 0.1} activeDot={{ r: 5 }} />)}
      </AreaChart>
    </ResponsiveContainer>
  )
}
export function Donut({ data, center, sub, format = (v: number) => money(v) }: { data: { name: string; value: number; color: string }[]; center: string; sub: string; format?: (v: number) => string }) {
  return (
    <div>
      <div className="relative mx-auto h-44 w-44">
        <PieChart width={176} height={176}>
          <Pie data={data} dataKey="value" innerRadius={62} outerRadius={84} paddingAngle={3} stroke="none" startAngle={90} endAngle={-270}>{data.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie>
          <Tooltip {...tip} formatter={(v: number) => format(v)} wrapperStyle={{ zIndex: 5 }} />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><p className="display num text-2xl font-extrabold">{center}</p><p className="text-xs text-mute">{sub}</p></div>
      </div>
      <ul className="mt-3 space-y-1.5">{data.map((d) => <li key={d.name} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: d.color }} /><span className="text-mute">{d.name}</span><b className="num ml-auto">{format(d.value)}</b></li>)}</ul>
    </div>
  )
}
