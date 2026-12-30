import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { diff, fromTables, KEYS } from './sync'
import type { DB, Settings } from './types'

// Se crea al primer uso: la demo sin claves nunca lo instancia.
let client: SupabaseClient | undefined
export const supabase = () => (client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY))

/** Supabase entrega hasta 1000 filas por consulta: se piden por páginas. */
async function all(table: string) {
  const out: any[] = []
  for (let from = 0; ; from += 1000) {
    let q = supabase().from(table).select('*').range(from, from + 999)
    for (const k of KEYS[table]) q = q.order(k)
    const { data, error } = await q
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}
export async function loadRemote(defaults: Settings): Promise<DB> {
  const names = Object.keys(KEYS)
  const rows = await Promise.all(names.map(all))
  return fromTables(Object.fromEntries(names.map((n, i) => [n, rows[i]])), defaults)
}
export async function saveRemote(prev: DB, next: DB) {
  const { empty, ...changes } = diff(prev, next)
  if (empty) return
  const { error } = await supabase().rpc('apply_changes', { changes })
  if (error) throw error
}
