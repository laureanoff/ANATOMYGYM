/** Con Supabase configurado la app usa la fecha real; la demo queda fija en sus datos de ejemplo. */
export const REMOTE = Boolean(import.meta.env?.VITE_SUPABASE_URL && import.meta.env?.VITE_SUPABASE_ANON_KEY)
const now = new Date()
export const TODAY = REMOTE ? new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '2026-12-28'
export const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
export const money = (n: number) => ars.format(Math.round(n))
export const short = (n: number) => Math.abs(n) >= 1e6 ? `$${(n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M` : `$${Math.round(n / 1000)} mil`
export const fdate = (d?: string) => d ? d.split('-').reverse().join('/') : '—'
export const periodLabel = (p: string) => `${MONTHS[+p.slice(5, 7) - 1]} ${p.slice(0, 4)}`
export const periodOf = (date: string) => date.slice(0, 7)
export const shiftPeriod = (p: string, delta: number) => {
  const t = +p.slice(0, 4) * 12 + +p.slice(5, 7) - 1 + delta
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}
export const uid = () => Math.random().toString(36).slice(2, 10)
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
