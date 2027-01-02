import { useState } from 'react'
import { Plus, FileDown, Pencil, Copy, Trash2, ArrowUp, ArrowDown, X, Users, MessageCircle, Dumbbell, Play } from 'lucide-react'
import { useStore } from '../data/store'
import { EXERCISES, MUSCLES, type Exercise, type Muscle, type Level } from '../data/exercises'
import type { Routine, RoutineItem } from '../data/routines'
import { norm, uid } from '../lib/format'
import { routinePdf } from '../lib/routinePdf'
import { Button, Card, Confirm, Empty, Field, IconButton, Modal, PageHeader, SearchBox, Tabs } from '../components/ui'
import { MuscleMap } from '../components/MuscleMap'
import ExerciseSheet from '../components/ExerciseSheet'

export function useExercises() {
  const { db } = useStore()
  const list = [...db.exercises, ...EXERCISES]
  const map = new Map(list.map((e) => [e.id, e]))
  return { list, find: (id: string) => map.get(id) }
}
export const loadOf = (r: Routine, find: (id: string) => Exercise | undefined) =>
  r.days.flatMap((d) => d.items).reduce<Partial<Record<Muscle, number>>>((a, it) => { const e = find(it.exerciseId); if (e) a[e.muscle] = (a[e.muscle] ?? 0) + it.sets; return a }, {})

export default function Routines() {
  const { db, update, toast } = useStore()
  const { list, find } = useExercises()
  const [tab, setTab] = useState<'Rutinas' | 'Biblioteca'>('Rutinas')
  const [editing, setEditing] = useState<Routine | null>(null)
  const [sending, setSending] = useState<Routine | null>(null)
  const [del, setDel] = useState<Routine | null>(null)
  const blank = (): Routine => ({ id: uid(), name: '', goal: 'Tonificación', level: 'Inicial', notes: '', studentIds: [], days: [{ name: 'Día 1', items: [] }] })
  if (editing) return <Editor initial={editing} onClose={() => setEditing(null)} />

  return (
    <>
      <PageHeader title="Rutinas" sub={`${db.routines.length} rutinas · ${list.length} ejercicios en la biblioteca`}>
        <Button icon={Plus} onClick={() => setEditing(blank())}>Nueva rutina</Button>
      </PageHeader>
      <Tabs options={['Rutinas', 'Biblioteca'] as const} value={tab} onChange={setTab} />
      {tab === 'Biblioteca' ? <Library /> : db.routines.length === 0 ? <Card><Empty title="Todavía no hay rutinas" hint="Creá la primera y descargala en PDF para pasársela a tus alumnos." /></Card> : (
        <div className="stagger grid gap-4 lg:grid-cols-2">
          {db.routines.map((r) => (
            <article key={r.id} className="card lift flex min-w-0 flex-col p-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="flex flex-wrap gap-1.5">{[r.goal, r.level, `${r.days.length} ${r.days.length === 1 ? 'día' : 'días'}`].map((t) => <span key={t} className="chip">{t}</span>)}</div>
                  <h2 className="display mt-3 text-xl font-extrabold">{r.name}</h2>
                  <p className="mt-1 text-mute">{r.days.reduce((a, d) => a + d.items.length, 0)} ejercicios</p>
                  <p className="mt-2 flex items-center gap-1.5 text-mute"><Users size={14} />{r.studentIds.length ? `${r.studentIds.length} ${r.studentIds.length === 1 ? 'alumno asignado' : 'alumnos asignados'}` : 'Sin asignar'}</p>
                </div>
                <MuscleMap load={loadOf(r, find)} className="h-36" />
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                <Button icon={FileDown} onClick={() => setSending(r)}>PDF y envío</Button>
                <Button variant="ghost" icon={Pencil} onClick={() => setEditing(r)}>Editar</Button>
                <span className="ml-auto flex"><IconButton icon={Copy} label="Duplicar" onClick={() => { update((d) => ({ ...d, routines: [...d.routines, { ...structuredClone(r), id: uid(), name: `${r.name} (copia)`, studentIds: [] }] })); toast('Rutina duplicada') }} /><IconButton icon={Trash2} label="Eliminar" onClick={() => setDel(r)} /></span>
              </div>
            </article>
          ))}
        </div>
      )}
      {sending && <Send routine={sending} onClose={() => setSending(null)} />}
      {del && <Confirm title="Eliminar rutina" text={`"${del.name}" se borra y no se puede recuperar.`} label="Eliminar" onClose={() => setDel(null)} onConfirm={() => { update((d) => ({ ...d, routines: d.routines.filter((r) => r.id !== del.id) })); toast('Rutina eliminada') }} />}
    </>
  )
}

function Send({ routine, onClose }: { routine: Routine; onClose: () => void }) {
  const { db, toast } = useStore()
  const { find } = useExercises()
  const [sid, setSid] = useState(routine.studentIds[0] ?? '')
  const student = db.students.find((s) => s.id === sid)
  const [guide, setGuide] = useState(true)
  const [busy, setBusy] = useState(false)
  const g = db.settings
  const text = [`*${g.gymName}* · ${routine.name}`, ...routine.days.flatMap((d) => ['', `*${d.name}*`, ...d.items.map((i) => `• ${find(i.exerciseId)?.name}: ${i.sets} x ${i.reps}`)])].join('\n')
  const phone = student?.phone.replace(/\D/g, '')
  return (
    <Modal title="Pasar rutina" onClose={onClose} footer={<>
      <Button variant="ghost" icon={Copy} onClick={() => navigator.clipboard?.writeText(text).then(() => toast('Texto copiado'), () => toast('No se pudo copiar', 'error'))}>Copiar texto</Button>
      <a className="btn-ghost" target="_blank" rel="noreferrer" href={`https://wa.me/${phone ? '549' + phone : ''}?text=${encodeURIComponent(text)}`}><MessageCircle size={16} />WhatsApp</a>
      <Button icon={FileDown} disabled={busy} onClick={async () => { setBusy(true); const ok = await routinePdf(routine, find, { name: g.gymName, teacher: g.teacher, phone: g.phone, logo: g.logo }, student?.name, guide).catch(() => false); setBusy(false); toast(ok ? 'PDF generado' : 'No se pudo descargar', ok ? 'ok' : 'error') }}>{busy ? 'Armando PDF…' : 'Descargar PDF'}</Button>
    </>}>
      <Field label="Para quién (aparece en el PDF)"><select className="input" value={sid} onChange={(e) => setSid(e.target.value)}><option value="">Sin nombre</option>{db.students.filter((s) => s.status === 'activo' && !s.archived).sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}{routine.studentIds.includes(s.id) ? ' · asignada' : ''}</option>)}</select></Field>
      <label className="mt-3 flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-[#d8141c]" checked={guide} onChange={(e) => setGuide(e.target.checked)} /><span><b>Incluir cómo se hace cada ejercicio</b><span className="block text-mute">Imágenes de inicio y final, pasos y errores a evitar.</span></span></label>
      <p className="mt-3 text-mute">WhatsApp envía el texto. Para mandar el PDF, descargalo y adjuntalo en el chat.</p>
    </Modal>
  )
}

function Filters({ q, setQ, muscle, setMuscle }: { q: string; setQ: (v: string) => void; muscle: string; setMuscle: (v: string) => void }) {
  return <div className="space-y-2"><div className="flex"><SearchBox value={q} onChange={setQ} placeholder="Buscar ejercicio o equipamiento" /></div><Tabs options={['Todos', ...MUSCLES]} value={muscle} onChange={setMuscle} /></div>
}
const filterEx = (list: Exercise[], q: string, muscle: string) => list.filter((e) => (muscle === 'Todos' || e.muscle === muscle) && norm(`${e.name} ${e.equipment}`).includes(norm(q)))

function Library() {
  const { update, toast } = useStore()
  const { list } = useExercises()
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('Todos')
  const [limit, setLimit] = useState(24)
  const [adding, setAdding] = useState(false)
  const [seeing, setSeeing] = useState<Exercise | null>(null)
  const [f, setF] = useState({ name: '', muscle: 'Pecho' as Muscle, equipment: '', level: 'Inicial' as Level, cue: '' })
  const rows = filterEx(list, q, muscle)
  const save = () => {
    if (!f.name.trim()) return toast('Ingresá el nombre del ejercicio', 'error')
    if (list.some((e) => norm(e.name) === norm(f.name.trim()))) return toast('Ese ejercicio ya existe', 'error')
    update((d) => ({ ...d, exercises: [{ ...f, name: f.name.trim(), id: uid(), custom: true }, ...d.exercises] })); toast('Ejercicio agregado'); setAdding(false); setF({ ...f, name: '', cue: '' })
  }
  return (
    <>
      <Filters q={q} setQ={setQ} muscle={muscle} setMuscle={setMuscle} />
      <div className="flex items-center justify-between gap-2"><p className="text-mute">{rows.length} ejercicios</p><Button variant="ghost" icon={Plus} onClick={() => setAdding(true)}>Ejercicio propio</Button></div>
      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.slice(0, limit).map((e) => (
          <article key={e.id} className="card lift flex min-w-0 gap-3 p-4">
            <MuscleMap load={{ [e.muscle]: 1 }} className="h-24 shrink-0" />
            <div className="min-w-0"><h3 className="font-semibold">{e.name}</h3><p className="mt-0.5 text-xs text-mute">{e.muscle} · {e.equipment} · {e.level}{e.custom && ' · Propio'}</p><p className="mt-2 text-xs">{e.cue}</p><button type="button" className="chip mt-2 !border-brand !text-brand" onClick={() => setSeeing(e)}><Play size={12} />{e.custom ? 'Ver ficha' : 'Ver en 3D'}</button></div>
          </article>
        ))}
      </div>
      {!rows.length && <Card><Empty title="Sin resultados" hint="Probá con otra búsqueda o agregalo como ejercicio propio." /></Card>}
      {rows.length > limit && <div className="text-center"><Button variant="ghost" onClick={() => setLimit(limit + 36)}>Ver más ejercicios</Button></div>}
      {seeing && <ExerciseSheet exercise={seeing} onClose={() => setSeeing(null)} />}
      {adding && (
        <Modal title="Ejercicio propio" onClose={() => setAdding(false)} footer={<Button onClick={save}>Guardar</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre" wide><input className="input" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Grupo muscular"><select className="input" value={f.muscle} onChange={(e) => setF({ ...f, muscle: e.target.value as Muscle })}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></Field>
            <Field label="Nivel"><select className="input" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value as Level })}><option>Inicial</option><option>Intermedio</option><option>Avanzado</option></select></Field>
            <Field label="Equipamiento" wide><input className="input" value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value })} /></Field>
            <Field label="Indicación técnica" wide><input className="input" value={f.cue} onChange={(e) => setF({ ...f, cue: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </>
  )
}

function Editor({ initial, onClose }: { initial: Routine; onClose: () => void }) {
  const { db, update, toast } = useStore()
  const { list, find } = useExercises()
  const [r, setR] = useState<Routine>(() => structuredClone(initial))
  const [day, setDay] = useState(0)
  const [picking, setPicking] = useState(false)
  const [seeing, setSeeing] = useState<Exercise | null>(null)
  const [q, setQ] = useState(''), [muscle, setMuscle] = useState('Todos')
  const [sq, setSq] = useState('')
  const cur = r.days[day]
  const setItems = (items: RoutineItem[]) => setR({ ...r, days: r.days.map((d, i) => (i === day ? { ...d, items } : d)) })
  const patch = (i: number, p: Partial<RoutineItem>) => setItems(cur.items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const move = (i: number, to: number) => { const a = [...cur.items];[a[i], a[to]] = [a[to], a[i]]; setItems(a) }
  const save = () => {
    if (!r.name.trim()) return toast('Poné un nombre a la rutina', 'error')
    if (r.days.some((d) => !d.items.length)) return toast('Hay un día sin ejercicios', 'error')
    update((d) => ({ ...d, routines: d.routines.some((x) => x.id === r.id) ? d.routines.map((x) => (x.id === r.id ? r : x)) : [...d.routines, r] }))
    toast('Rutina guardada'); onClose()
  }
  const students = db.students.filter((s) => !s.archived && s.status === 'activo').filter((s) => r.studentIds.includes(s.id) || (sq && norm(s.name).includes(norm(sq)))).slice(0, 20)

  return (
    <>
      <PageHeader title={initial.name || 'Nueva rutina'} sub="Armá los días, ajustá series y asignala"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save}>Guardar rutina</Button></PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre" wide><input className="input" value={r.name} placeholder="Ej: Fuerza tren superior" onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
              <Field label="Objetivo"><select className="input" value={r.goal} onChange={(e) => setR({ ...r, goal: e.target.value })}>{['Adaptación', 'Tonificación', 'Hipertrofia', 'Fuerza', 'Resistencia', 'Descenso de peso', 'Movilidad'].map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Nivel"><select className="input" value={r.level} onChange={(e) => setR({ ...r, level: e.target.value })}><option>Inicial</option><option>Intermedio</option><option>Avanzado</option></select></Field>
              <Field label="Indicaciones generales" wide><textarea className="input" rows={2} value={r.notes} onChange={(e) => setR({ ...r, notes: e.target.value })} /></Field>
            </div>
          </Card>
          <div className="flex flex-wrap items-center gap-2">
            {r.days.map((d, i) => <button type="button" key={i} onClick={() => setDay(i)} className={`chip !px-3.5 !py-2 ${i === day ? '!border-brand !bg-brand !text-white' : ''}`}>{d.name || `Día ${i + 1}`}</button>)}
            <Button variant="ghost" icon={Plus} onClick={() => { setR({ ...r, days: [...r.days, { name: `Día ${r.days.length + 1}`, items: [] }] }); setDay(r.days.length) }}>Día</Button>
          </div>
          <Card>
            <div className="mb-3 flex gap-2"><input aria-label="Nombre del día" className="input display font-bold" value={cur.name} onChange={(e) => setR({ ...r, days: r.days.map((d, i) => (i === day ? { ...d, name: e.target.value } : d)) })} />{r.days.length > 1 && <IconButton icon={Trash2} label="Quitar día" onClick={() => { setR({ ...r, days: r.days.filter((_, i) => i !== day) }); setDay(0) }} />}</div>
            {!cur.items.length && <Empty title="Día vacío" hint="Sumá ejercicios desde la biblioteca." />}
            <ol className="space-y-2">
              {cur.items.map((it, i) => { const e = find(it.exerciseId); return (
                <li key={i} className="rise rounded-xl border border-line bg-soft/60 p-3">
                  <div className="flex items-center gap-2"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand text-xs font-bold text-white">{i + 1}</span><div className="min-w-0"><p className="truncate font-semibold">{e?.name}</p><p className="text-xs text-mute">{e?.muscle} · {e?.equipment}</p></div>
                    <span className="ml-auto flex">{e && <IconButton icon={Play} label="Ver cómo se hace" onClick={() => setSeeing(e)} />}<IconButton icon={ArrowUp} label="Subir" disabled={i === 0} onClick={() => move(i, i - 1)} /><IconButton icon={ArrowDown} label="Bajar" disabled={i === cur.items.length - 1} onClick={() => move(i, i + 1)} /><IconButton icon={X} label="Quitar" onClick={() => setItems(cur.items.filter((_, j) => j !== i))} /></span></div>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-[80px_110px_100px_1fr]">
                    <Field label="Series"><input className="input num" type="number" min="1" value={it.sets} onChange={(ev) => patch(i, { sets: Number(ev.target.value) })} /></Field>
                    <Field label="Reps"><input className="input" value={it.reps} onChange={(ev) => patch(i, { reps: ev.target.value })} /></Field>
                    <Field label="Pausa"><input className="input" value={it.rest} onChange={(ev) => patch(i, { rest: ev.target.value })} /></Field>
                    <div className="col-span-3 sm:col-span-1"><Field label="Nota"><input className="input" placeholder={e?.cue} value={it.note} onChange={(ev) => patch(i, { note: ev.target.value })} /></Field></div>
                  </div>
                </li>) })}
            </ol>
            <div className="mt-3"><Button icon={Dumbbell} onClick={() => setPicking(true)}>Agregar ejercicios</Button></div>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Músculos trabajados"><div className="flex justify-center"><MuscleMap load={loadOf(r, find)} className="h-56" /></div></Card>
          <Card title="Asignar a alumnos">
            <input className="input" aria-label="Buscar alumno" placeholder="Buscar alumno" value={sq} onChange={(e) => setSq(e.target.value)} />
            <ul className="mt-2 max-h-64 overflow-y-auto">{students.map((s) => <li key={s.id}><label className="flex cursor-pointer items-center gap-2 py-1.5"><input type="checkbox" className="accent-[#d8141c]" checked={r.studentIds.includes(s.id)} onChange={(e) => setR({ ...r, studentIds: e.target.checked ? [...r.studentIds, s.id] : r.studentIds.filter((x) => x !== s.id) })} />{s.name}</label></li>)}</ul>
          </Card>
        </div>
      </div>
      {seeing && <ExerciseSheet exercise={seeing} onClose={() => setSeeing(null)} />}
      {picking && (
        <Modal title={`Agregar a ${cur.name}`} onClose={() => setPicking(false)} footer={<Button onClick={() => setPicking(false)}>Listo</Button>}>
          <Filters q={q} setQ={setQ} muscle={muscle} setMuscle={setMuscle} />
          <ul className="mt-3 divide-y divide-line">
            {filterEx(list, q, muscle).slice(0, 60).map((e) => { const n = cur.items.filter((i) => i.exerciseId === e.id).length; return (
              <li key={e.id} className="flex items-center gap-3 py-2"><div className="min-w-0"><p className="font-semibold">{e.name}</p><p className="text-xs text-mute">{e.muscle} · {e.equipment}</p></div>
                <span className="ml-auto shrink-0"><IconButton icon={Play} label={`Ver cómo se hace ${e.name}`} onClick={() => { setPicking(false); setSeeing(e) }} /></span>
                <button type="button" className={`chip shrink-0 ${n ? '!border-brand !text-brand' : ''}`} onClick={() => setItems([...cur.items, { exerciseId: e.id, sets: 3, reps: '12', rest: '60 s', note: '' }])}>{n ? `Agregado${n > 1 ? ' ×' + n : ''}` : '+ Agregar'}</button></li>) })}
          </ul>
        </Modal>
      )}
    </>
  )
}
