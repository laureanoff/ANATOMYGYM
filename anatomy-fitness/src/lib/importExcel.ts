import type { Student, Charge, Payment, Income, Expense, Plan } from '../data/types'
import { MONTHS, norm } from './format'

export type Rows = unknown[][]
export interface Issue { type: string; where: string; detail: string }
export interface MonthSummary { period: string; students: number; collected: number; expenses: number }
export interface ImportResult { students: Student[]; charges: Charge[]; payments: Payment[]; incomes: Income[]; expenses: Expense[]; plans: Plan[]; issues: Issue[]; months: MonthSummary[]; onlyAttendance: string[] }

const PLAN_KEYS: Record<string, [string, string]> = { 'pase libre': ['libre', 'Pase libre'], 'hasta 3 veces': ['3v', 'Hasta 3 veces'], '3v recargo': ['3vr', '3V recargo'], 'pl recargo': ['plr', 'PL recargo'] }
const text = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v == null ? '' : String(v))
const title = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null)
const ars = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`
const monthIndex = (sheet: string) => MONTHS.findIndex((m) => norm(m) === norm(sheet.trim()))

/** "$70.497.18" → 70497.18 */
export function parseAmount(s: string) {
  const clean = s.replace(/[^\d.,]/g, '')
  if (!clean) return null
  const dec = clean.match(/[.,](\d{1,2})$/)
  const whole = (dec ? clean.slice(0, -dec[0].length) : clean).replace(/[.,]/g, '')
  return Number(whole + (dec ? '.' + dec[1] : ''))
}
const distance = (a: string, b: string) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur }
  return prev[b.length]
}
const find = (rows: Rows, label: string) => { for (let r = 0; r < Math.min(rows.length, 8); r++) { const c = rows[r].findIndex((v) => norm(text(v)) === norm(label)); if (c >= 0) return { r, c } } return null }

export function parseWorkbooks(fees: Record<string, Rows>, attendance: Record<string, Rows> | null, year: number): ImportResult {
  const out: ImportResult = { students: [], charges: [], payments: [], incomes: [], expenses: [], plans: [], issues: [], months: [], onlyAttendance: [] }
  const issue = (type: string, where: string, detail: string) => out.issues.push({ type, where, detail })
  const byName = new Map<string, Student>()
  const lastSeen = new Map<string, string>()
  const prices = new Map<string, number>()
  let n = 0
  const sheets = Object.keys(fees).filter((s) => monthIndex(s) >= 0).sort((a, b) => monthIndex(a) - monthIndex(b))

  for (const sheet of sheets) {
    const rows = fees[sheet], period = `${year}-${String(monthIndex(sheet) + 1).padStart(2, '0')}`
    const at = (v: unknown, where: string) => {
      if (v instanceof Date) { if (v.getUTCFullYear() === year) return v.toISOString().slice(0, 10); issue('Fecha dudosa (se importa sin fecha)', where, `Dice ${v.toISOString().slice(0, 10).split('-').reverse().join('/')}`); return '' }
      issue('Sin fecha', where, text(v) ? `Dice "${text(v)}"` : 'Celda vacía'); return ''
    }
    const planAt = find(rows, 'Plan')
    const table = new Map<string, number>()
    if (planAt) for (let r = planAt.r + 1; r < planAt.r + 6; r++) { const k = PLAN_KEYS[norm(text(rows[r]?.[planAt.c]))]; const p = num(rows[r]?.[planAt.c + 1]); if (k && p) { table.set(k[0], p); prices.set(k[0], p) } }

    const head = find(rows, 'Nombre')
    let collected = 0; const seen = new Set<string>()
    if (!head) issue('Hoja no reconocida', sheet, 'No se encontró la columna "Nombre"')
    else {
      const col = (label: string) => rows[head.r].findIndex((v) => norm(text(v)) === norm(label))
      const c = { plan: col('Producto'), fee: col('Cuota'), date: col('Fecha de Pago'), method: col('Medio de Pago'), paid: col('Importe Cobrado') }
      rows.slice(head.r + 1).forEach((row, i) => {
        const raw = text(row[head.c]); if (raw.length < 4) return
        const where = `${sheet}, fila ${head.r + i + 2} · ${title(raw)}`
        const key = norm(raw)
        const paid = num(row[c.paid]) ?? (text(row[c.paid]) ? parseAmount(text(row[c.paid])) : null) ?? 0
        const planKey = PLAN_KEYS[norm(text(row[c.plan]))]
        const method = text(row[c.method]) || 'Sin especificar'
        if (!planKey) {
          if (paid > 0) { out.incomes.push({ id: `ii${++n}`, date: at(row[c.date], where), period, concept: `${title(raw)} · sin plan en planilla`, category: 'Clases sueltas', amount: paid, method, note: `Importado de ${sheet}` }); collected += paid; issue('Cobro sin plan (va como ingreso suelto)', where, ars(paid)) }
          else issue('Fila sin plan ni cobro (no se importa)', where, '')
          return
        }
        let st = byName.get(key)
        if (!st) { st = { id: `ia${byName.size + 1}`, name: title(raw), phone: '', joined: '', status: 'inactivo', planId: planKey[0], customFee: null, notes: '', archived: false }; byName.set(key, st) }
        st.planId = planKey[0]; lastSeen.set(st.id, period); seen.add(st.id)
        let fee = num(row[c.fee])
        if (!fee) { fee = table.get(planKey[0]) ?? paid; issue('Cuota vacía (se toma el precio del plan de ese mes)', where, ars(fee)) }
        const existing = out.charges.find((x) => x.studentId === st!.id && x.period === period)
        if (existing) issue('Alumno repetido en el mes (una sola cuota, pagos sumados)', where, '')
        else out.charges.push({ studentId: st.id, period, planId: planKey[0], amount: fee })
        if (paid > 0) {
          if (method === 'Sin especificar') issue('Pago sin medio de pago', where, ars(paid))
          if (paid > fee) issue('Cobrado mayor que la cuota', where, `${ars(paid)} sobre ${ars(fee)}`)
          const date = at(row[c.date], where)
          if (date && date.slice(0, 7) !== period) issue('Pago en otro mes (cuenta como ingreso en su fecha)', where, date.split('-').reverse().join('/'))
          out.payments.push({ id: `ip${++n}`, studentId: st.id, period, date, amount: paid, method, note: '' }); collected += paid
        }
      })
    }

    let spent = 0
    const exp = find(rows, 'Tipo')
    if (exp) for (let r = exp.r + 1; r < rows.length; r++) {
      const row = rows[r], kind = text(row[exp.c]); const rawAmount = row[exp.c + 3]
      if (norm(kind) === 'total') break
      if (!kind) continue
      const where = `${sheet}, fila ${r + 1} · ${kind}`
      let amount = num(rawAmount)
      if (amount == null && text(rawAmount)) { amount = parseAmount(text(rawAmount)); if (amount) issue('Importe escrito como texto (verificar)', where, `"${text(rawAmount)}" se lee como ${ars(amount)}`) }
      if (!amount) { issue('Anotación sin importe (no se importa)', where, ''); continue }
      const scope = norm(text(row[exp.c + 2])) === 'personal' ? 'Personal' : 'Gimnasio'
      out.expenses.push({ id: `ie${++n}`, date: at(row[exp.c + 1], where), period, category: kind, amount, description: '', scope }); spent += amount
    }
    if (seen.size || spent) out.months.push({ period, students: seen.size, collected, expenses: spent })
  }

  const latest = out.months[out.months.length - 1]?.period
  out.students = [...byName.values()].map((s) => ({ ...s, status: lastSeen.get(s.id) === latest ? 'activo' : 'inactivo' }))
  out.plans = Object.values(PLAN_KEYS).filter(([id]) => prices.has(id)).map(([id, name]) => ({ id, name, price: prices.get(id)! }))

  const keys = [...byName.keys()]
  keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => {
    if (distance(a, b) <= 2 || a.split(' ').sort().join() === b.split(' ').sort().join()) issue('Posibles duplicados (no se unen solos)', `${byName.get(a)!.name} / ${byName.get(b)!.name}`, '')
  }))

  if (attendance) {
    const missing = new Set<string>()
    Object.entries(attendance).filter(([s]) => monthIndex(s) >= 0).forEach(([, rows]) => {
      const head = find(rows, 'APELLIDO Y NOMBRE'); if (!head) return
      rows.slice(head.r + 1).forEach((r) => { const raw = text(r[head.c]); if (raw.length > 3 && !byName.has(norm(raw))) missing.add(title(raw)) })
    })
    out.onlyAttendance = [...missing].sort()
  }
  return out
}
