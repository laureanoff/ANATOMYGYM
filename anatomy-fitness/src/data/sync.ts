/* Traducción entre los datos de la app y las tablas, y cálculo de qué cambió. */
import type { DB, Settings } from './types'

type Row = Record<string, unknown>
export type Tables = Record<string, Row[]>
export const KEYS: Record<string, string[]> = {
  settings: ['id'], plans: ['id'], students: ['id'], student_notes: ['student_id'], charges: ['student_id', 'period'], payments: ['id'],
  incomes: ['id'], expenses: ['id'], exercises: ['id'], routines: ['id'], routine_students: ['routine_id', 'student_id'],
}
const nil = (v: unknown) => (v === '' || v === undefined ? null : v)

export function toTables(db: DB): Tables {
  return {
    settings: [{ id: true, data: db.settings }],
    plans: db.plans.map((p) => ({ id: p.id, name: p.name, price: p.price })),
    students: db.students.map((s) => ({ id: s.id, name: s.name, phone: s.phone, email: nil(s.email), birth: nil(s.birth), joined: nil(s.joined), status: s.status, plan_id: nil(s.planId), custom_fee: s.customFee, archived: s.archived })),
    student_notes: db.students.filter((s) => s.notes).map((s) => ({ student_id: s.id, notes: s.notes })),
    charges: db.charges.map((c) => ({ student_id: c.studentId, period: c.period, plan_id: nil(c.planId), amount: c.amount })),
    payments: db.payments.map((p) => ({ id: p.id, student_id: p.studentId, period: p.period, paid_on: nil(p.date), amount: p.amount, method: p.method, note: p.note })),
    incomes: db.incomes.map((i) => ({ id: i.id, received_on: nil(i.date), period: nil(i.period), concept: i.concept, category: i.category, amount: i.amount, method: i.method, note: i.note })),
    expenses: db.expenses.map((e) => ({ id: e.id, spent_on: nil(e.date), period: nil(e.period), category: e.category, amount: e.amount, description: e.description, scope: e.scope })),
    exercises: db.exercises.map((e) => ({ id: e.id, name: e.name, muscle: e.muscle, equipment: e.equipment, level: e.level, cue: e.cue, custom: true })),
    routines: db.routines.map((r) => ({ id: r.id, name: r.name, goal: r.goal, level: r.level, notes: r.notes, days: r.days })),
    routine_students: db.routines.flatMap((r) => r.studentIds.map((student_id) => ({ routine_id: r.id, student_id }))),
  }
}

export function fromTables(t: Record<string, any[]>, defaults: Settings): DB {
  const notes = new Map(t.student_notes.map((n) => [n.student_id, n.notes]))
  return {
    settings: { ...defaults, ...(t.settings[0]?.data ?? {}) },
    plans: t.plans.map((p) => ({ id: p.id, name: p.name, price: Number(p.price) })),
    students: t.students.map((s) => ({ id: s.id, name: s.name, phone: s.phone, email: s.email ?? '', birth: s.birth ?? '', joined: s.joined ?? '', status: s.status, planId: s.plan_id ?? '', customFee: s.custom_fee == null ? null : Number(s.custom_fee), notes: notes.get(s.id) ?? '', archived: s.archived })),
    charges: t.charges.map((c) => ({ studentId: c.student_id, period: c.period, planId: c.plan_id ?? '', amount: Number(c.amount) })),
    payments: t.payments.map((p) => ({ id: p.id, studentId: p.student_id, period: p.period, date: p.paid_on ?? '', amount: Number(p.amount), method: p.method, note: p.note })),
    incomes: t.incomes.map((i) => ({ id: i.id, date: i.received_on ?? '', period: i.period ?? undefined, concept: i.concept, category: i.category, amount: Number(i.amount), method: i.method, note: i.note })),
    expenses: t.expenses.map((e) => ({ id: e.id, date: e.spent_on ?? '', period: e.period ?? undefined, category: e.category, amount: Number(e.amount), description: e.description, scope: e.scope })),
    exercises: t.exercises.filter((e) => e.custom).map((e) => ({ id: e.id, name: e.name, muscle: e.muscle, equipment: e.equipment, level: e.level, cue: e.cue, custom: true })),
    routines: t.routines.map((r) => ({ id: r.id, name: r.name, goal: r.goal, level: r.level, notes: r.notes, days: r.days, studentIds: t.routine_students.filter((x) => x.routine_id === r.id).map((x) => x.student_id) })),
  }
}

const stable = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))

export function diff(prev: DB, next: DB) {
  const a = toTables(prev), b = toTables(next)
  const upsert: Tables = {}, del: Tables = {}
  for (const [table, keys] of Object.entries(KEYS)) {
    const id = (r: Row) => keys.map((k) => r[k]).join('|')
    const before = new Map(a[table].map((r) => [id(r), r]))
    const after = new Set(b[table].map(id))
    const changed = b[table].filter((r) => !before.has(id(r)) || stable(before.get(id(r))) !== stable(r))
    const gone = a[table].filter((r) => !after.has(id(r))).map((r) => Object.fromEntries(keys.map((k) => [k, r[k]])))
    if (changed.length) upsert[table] = changed
    if (gone.length) del[table] = gone
  }
  return { upsert, delete: del, empty: !Object.keys(upsert).length && !Object.keys(del).length }
}
