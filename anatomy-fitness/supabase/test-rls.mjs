// Prueba de permisos sin servidor: node supabase/test-rls.mjs
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
  create role authenticated; grant usage on schema auth, public to authenticated;`)
await db.exec(readFileSync(new URL('./migrations/0001_inicial.sql', import.meta.url), 'utf8'))
await db.exec('grant select, insert, update, delete on all tables in schema public to authenticated')
const [admin, ana, beto, nuevo] = [1, 2, 3, 4].map((n) => `00000000-0000-0000-0000-00000000000${n}`)
for (const u of [admin, ana, beto, nuevo]) await db.query('insert into auth.users values ($1)', [u])
await db.query("update profiles set role='admin' where id=$1", [admin])
for (const [u, name] of [[ana, 'Ana Prueba'], [beto, 'Beto Prueba']]) {
  const { rows: [s] } = await db.query('insert into students(user_id,name) values ($1,$2) returning id', [u, name])
  await db.query("insert into charges values ($1,'2026-12',null,100)", [s.id])
  await db.query("insert into student_notes values ($1,'privado')", [s.id])
}
await db.query("insert into expenses(spent_on,category,amount) values ('2026-12-01','Luz',10)")
const as = async (u, sql) => { await db.exec(`reset role; select set_config('app.uid','${u}',false); set role authenticated`); return db.query(sql) }
const count = async (u, t) => (await as(u, `select * from ${t}`)).rows.length
assert.equal(await count(admin, 'students'), 2)
assert.equal(await count(ana, 'students'), 1)
assert.equal(await count(ana, 'charges'), 1)
assert.equal(await count(ana, 'expenses'), 0)
assert.equal(await count(ana, 'student_notes'), 0)
for (const t of ['students', 'charges', 'expenses', 'plans', 'exercises']) assert.equal(await count(nuevo, t), 0)
assert.equal((await as(ana, "update profiles set role='admin' returning id")).rows.length, 0)
assert.equal((await as(ana, 'update charges set amount=0 returning amount')).rows.length, 0)
await assert.rejects(as(ana, "insert into expenses(spent_on,category,amount) values ('2026-12-01','x',1)"))
await assert.rejects(as(admin, "insert into charges select student_id, period, null, 1 from charges limit 1"))
await assert.rejects(as(ana, "select apply_changes('{}')"))
console.log('Permisos correctos')
