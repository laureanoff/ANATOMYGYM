// Ida y vuelta: datos de la app → cambios → base → datos de la app.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { seed } from '../src/data/seed'
import { diff, fromTables, toTables, KEYS } from '../src/data/sync'
import type { DB } from '../src/data/types'
;(async () => {
  const db = new PGlite()
  await db.exec(`create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
    create role authenticated; grant usage on schema auth, public to authenticated;`)
  await db.exec(readFileSync('supabase/instalar.sql', 'utf8'))
  await db.exec('grant select, insert, update, delete on all tables in schema public to authenticated')
  const admin = '00000000-0000-0000-0000-000000000001'
  await db.query('insert into auth.users values ($1)', [admin]); await db.query("update profiles set role='admin'")
  await db.exec(`select set_config('app.uid','${admin}',false); set role authenticated`)
  const apply = async (a: DB, b: DB) => { const { empty, ...changes } = diff(a, b); if (!empty) await db.query('select apply_changes($1)', [JSON.stringify(changes)]) }
  const read = async () => {
    const t: any = {}
    // Fechas como texto, igual que las entrega la API de Supabase.
    for (const name of Object.keys(KEYS)) t[name] = (await db.query<any>(`select to_jsonb(x) j from ${name} x`)).rows.map((r) => r.j)
    return fromTables(t, seed().settings)
  }
  const same = (a: DB, b: DB) => { for (const [name, keys] of Object.entries(KEYS)) { const s = (d: DB) => toTables(d)[name].map((r) => JSON.stringify(r, Object.keys(r).sort())).sort(); if (name !== 'settings') assert.deepEqual(s(a), s(b), name + keys) } assert.deepEqual(a.settings, b.settings) }

  const empty: DB = { ...seed(), students: [], charges: [], payments: [], incomes: [], expenses: [], routines: [], exercises: [], plans: (await read()).plans, settings: seed().settings }
  const full = seed()
  await apply(empty, full); same(await read(), full)
  const victim = full.payments[0]
  const edited: DB = { ...full,
    payments: full.payments.filter((p) => p.id !== victim.id),
    students: full.students.map((s, i) => (i === 0 ? { ...s, name: 'Nombre Editado', notes: '' } : i === 1 ? { ...s, notes: 'nueva nota' } : s)),
    routines: full.routines.slice(1) }
  await apply(full, edited); same(await read(), edited)
  // Una importación reemplaza todo.
  await apply(edited, empty); same(await read(), empty)
  console.log('Sincronización correcta')
})()
