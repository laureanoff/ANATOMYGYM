import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { seed } from './seed'
import type { DB } from './types'
import { emailFor, isAdminUser, local, MIN_PASSWORD } from '../lib/auth'
import { periodOf, REMOTE, TODAY } from '../lib/format'

/* Capa de datos única: sin Supabase guarda la demo en el navegador; con Supabase sincroniza la base. */
const KEY = 'anatomy-demo-v3'
const load = (): DB => { try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch { /* sin almacenamiento */ } return seed() }
const emptyDb = (): DB => ({ ...seed(), plans: [], students: [], charges: [], payments: [], incomes: [], expenses: [], routines: [], exercises: [] })

export type ToastKind = 'ok' | 'error'
export type Status = 'loading' | 'signed-out' | 'denied' | 'error' | 'ready'
interface Ctx {
  db: DB; update: (fn: (d: DB) => DB) => void; reset: () => void
  status: Status; signIn: (user: string, password: string, keep?: boolean) => Promise<string | null>; signOut: () => void
  changePassword: (current: string, next: string) => Promise<string | null>
  period: string; setPeriod: (p: string) => void
  toast: (msg: string, kind?: ToastKind) => void; toasts: { id: number; msg: string; kind: ToastKind }[]
}
const C = createContext<Ctx>(null!)
export const useStore = () => useContext(C)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => (REMOTE ? emptyDb() : load()))
  const [status, setStatus] = useState<Status>(REMOTE ? 'loading' : local.logged() ? 'ready' : 'signed-out')
  const [period, setPeriod] = useState(TODAY.slice(0, 7))
  const [toasts, setToasts] = useState<Ctx['toasts']>([])
  const current = useRef(db)
  const queue = useRef(Promise.resolve())
  const pending = useRef(0)

  const put = useCallback((d: DB) => { current.current = d; setDb(d) }, [])
  const toast = useCallback((msg: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, kind }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  const refresh = useCallback(async () => {
    const { supabase, loadRemote } = await import('./remote')
    const { data } = await supabase().auth.getSession()
    if (!data.session) { put(emptyDb()); return setStatus('signed-out') }
    try {
      const profile = await supabase().from('profiles').select('role').eq('id', data.session.user.id).maybeSingle()
      if (profile.error) throw profile.error
      if (profile.data?.role !== 'admin') return setStatus('denied')
      const next = await loadRemote(seed().settings)
      if (!pending.current) put(next)
      setStatus('ready')
    } catch { setStatus((s) => (s === 'ready' ? s : 'error')) }
  }, [put])

  useEffect(() => {
    if (!REMOTE) return
    refresh()
    const onFocus = () => { if (document.visibilityState === 'visible' && !pending.current) refresh() }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [refresh])

  const update = useCallback((fn: (d: DB) => DB) => {
    const prev = current.current, next = fn(prev)
    put(next)
    if (!REMOTE) { try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* idem */ } return }
    pending.current++
    queue.current = queue.current.then(async () => {
      try { const { saveRemote } = await import('./remote'); await saveRemote(prev, next); pending.current-- }
      catch { pending.current = 0; toast('No se pudo guardar. Revisá la conexión y repetí el último cambio.', 'error'); await refresh() }
    })
  }, [put, refresh, toast])

  const signIn = useCallback(async (user: string, password: string, keep = false) => {
    const wrong = 'Usuario o contraseña incorrectos.'
    if (!REMOTE) {
      if (!isAdminUser(user) || !(await local.check(password))) return wrong
      local.start(keep); setStatus('ready'); return null
    }
    const { supabase } = await import('./remote')
    const { error } = await supabase().auth.signInWithPassword({ email: emailFor(user), password })
    if (error) return error.status === 400 ? wrong : 'No se pudo conectar. Probá de nuevo.'
    setStatus('loading'); await refresh(); return null
  }, [refresh])
  const signOut = useCallback(async () => {
    if (!REMOTE) { local.end(); setStatus('signed-out'); return }
    const { supabase } = await import('./remote'); await supabase().auth.signOut(); put(emptyDb()); setStatus('signed-out')
  }, [put])
  const changePassword = useCallback(async (old: string, next: string) => {
    if (next.length < MIN_PASSWORD) return `La contraseña nueva necesita al menos ${MIN_PASSWORD} caracteres.`
    if (next === old) return 'La contraseña nueva tiene que ser distinta.'
    if (!REMOTE) {
      if (!(await local.check(old))) return 'La contraseña actual no es correcta.'
      await local.change(next); return null
    }
    const { supabase } = await import('./remote')
    const { data } = await supabase().auth.getUser()
    if (!data.user?.email) return 'Volvé a iniciar sesión.'
    const check = await supabase().auth.signInWithPassword({ email: data.user.email, password: old })
    if (check.error) return 'La contraseña actual no es correcta.'
    const { error } = await supabase().auth.updateUser({ password: next })
    return error ? 'No se pudo cambiar la contraseña. Probá con otra.' : null
  }, [])
  const reset = useCallback(() => { try { localStorage.removeItem(KEY) } catch { /* idem */ } put(seed()) }, [put])

  const value = useMemo<Ctx>(() => ({ db, update, reset, status, signIn, signOut, changePassword, period, setPeriod, toast, toasts }), [db, update, reset, status, signIn, signOut, changePassword, period, toast, toasts])
  return <C.Provider value={value}>{children}</C.Provider>
}

/* ---------- Cálculos ---------- */
export type FeeState = 'Pagado' | 'Pago parcial' | 'Pendiente'
export interface FeeRow { studentId: string; name: string; planId: string; amount: number; paid: number; due: number; state: FeeState; lastDate?: string; methods: string[] }

export function feeRows(db: DB, period: string): FeeRow[] {
  const by = new Map<string, DB['payments']>()
  db.payments.forEach((p) => { if (p.period === period) by.set(p.studentId, [...(by.get(p.studentId) ?? []), p]) })
  const names = new Map(db.students.map((s) => [s.id, s.name]))
  return db.charges.filter((c) => c.period === period).map((c) => {
    const ps = by.get(c.studentId) ?? []
    const paid = ps.reduce((a, p) => a + p.amount, 0)
    const due = Math.max(0, c.amount - paid)
    return { studentId: c.studentId, name: names.get(c.studentId) ?? '', planId: c.planId, amount: c.amount, paid, due,
      state: (due === 0 ? 'Pagado' : paid > 0 ? 'Pago parcial' : 'Pendiente') as FeeState,
      lastDate: ps.map((p) => p.date).sort().pop(), methods: [...new Set(ps.map((p) => p.method))] }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/** Un movimiento sin fecha (datos importados incompletos) cuenta en el mes de su planilla. */
export const payPeriod = (p: { date: string; period?: string }) => (p.date ? periodOf(p.date) : p.period ?? '')

/** Ingresos = pagos de cuotas + ingresos manuales. Cada cobro existe una sola vez. */
export function allIncomes(db: DB) {
  const names = new Map(db.students.map((s) => [s.id, s.name]))
  return [
    ...db.payments.map((p) => ({ id: p.id, date: p.date, concept: `Cuota · ${names.get(p.studentId)}`, category: 'Cuotas', amount: p.amount, method: p.method, note: p.note, period: p.period as string | undefined, auto: true })),
    ...db.incomes.map((i) => ({ ...i, auto: false })),
  ]
}
export const countedExpenses = (db: DB) => db.expenses.filter((e) => db.settings.includePersonal || e.scope === 'Gimnasio')

export function monthStats(db: DB, period: string) {
  const rows = feeRows(db, period)
  const income = allIncomes(db).filter((i) => payPeriod(i) === period).reduce((a, i) => a + i.amount, 0)
  const expense = countedExpenses(db).filter((e) => payPeriod(e) === period).reduce((a, e) => a + e.amount, 0)
  const charged = rows.reduce((a, r) => a + r.amount, 0)
  const collected = rows.reduce((a, r) => a + Math.min(r.paid, r.amount), 0)
  return {
    students: rows.length, income, expense, net: income - expense, charged, collected,
    pendingAmount: charged - collected, pendingCount: rows.filter((r) => r.due > 0).length,
    paid: rows.filter((r) => r.state === 'Pagado').length, partial: rows.filter((r) => r.state === 'Pago parcial').length, unpaid: rows.filter((r) => r.state === 'Pendiente').length,
    rate: charged ? (collected / charged) * 100 : 0, avgFee: rows.length ? charged / rows.length : 0,
  }
}
