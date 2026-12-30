import type { Muscle } from '../data/exercises'

type Shape = [Muscle, number, number, number, number, number?] // músculo, cx, cy, rx, ry, rotación
const mirror = (s: Shape[]) => s.flatMap((a) => (a[1] === 40 ? [a] : [a, [a[0], 80 - a[1], a[2], a[3], a[4], -(a[5] ?? 0)] as Shape]))
const FRONT = mirror([
  ['Hombros', 24, 38, 6, 6.5], ['Pecho', 33, 43, 7.5, 6], ['Bíceps', 20.5, 52, 3.8, 9, 8], ['Core', 40, 62, 7.5, 13],
  ['Cuádriceps', 32, 100, 6.5, 19, 3], ['Gemelos', 31, 140, 4, 13, 2],
])
const BACK = mirror([
  ['Hombros', 24, 38, 6, 6.5], ['Espalda', 33.5, 47, 7, 13, -12], ['Espalda', 40, 66, 5, 7], ['Tríceps', 20.5, 52, 3.8, 9, 8],
  ['Glúteos', 33.5, 80, 7, 7.5], ['Isquios', 32.5, 105, 5.8, 16, 3], ['Gemelos', 31, 137, 4.8, 12, 2],
])
const SILHOUETTE = 'M40 6a10 10 0 0 1 6 18l1 5 10 4q7 3 8 12l4 20q2 8 3 18l-5 2-7-20-4-15-2 18 1 9q4 12 2 30l-4 23-1 14-2 22 2 6h-9l-2-28-1-18-2-16-2 16-1 18-2 28h-9l2-6-2-22-1-14-4-23q-2-18 2-30l1-9-2-18-4 15-7 20-5-2q1-10 3-18l4-20q1-9 8-12l10-4 1-5a10 10 0 0 1 6-18z'

/** Figura estilizada propia: resalta los grupos musculares trabajados. */
export function MuscleMap({ load, className = 'h-40' }: { load: Partial<Record<Muscle, number>>; className?: string }) {
  const max = Math.max(1, ...Object.values(load))
  const all = load['Funcional'] || load['Cardio']
  const figure = (shapes: Shape[], x: number, label: string) => (
    <g transform={`translate(${x} 0)`}>
      <path d={SILHOUETTE} fill="var(--soft)" stroke="var(--line-strong)" strokeWidth=".8" />
      {shapes.map(([m, cx, cy, rx, ry, r = 0], i) => {
        const v = load[m]
        return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${r} ${cx} ${cy})`} fill={v ? '#f0252f' : all ? '#f0252f' : 'var(--line-strong)'} opacity={v ? 0.4 + 0.6 * (v / max) : all ? 0.22 : 0.45} className={v ? 'muscle-on' : undefined}><title>{m}</title></ellipse>
      })}
      <text x="40" y="172" textAnchor="middle" fontSize="7" fill="var(--mute)">{label}</text>
    </g>
  )
  return <svg viewBox="0 0 170 176" role="img" aria-label="Mapa muscular" className={`w-auto max-w-full ${className}`}>{figure(FRONT, 0, 'Frente')}{figure(BACK, 90, 'Espalda')}</svg>
}
