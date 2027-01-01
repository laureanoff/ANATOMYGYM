import type { Exercise } from '../data/exercises'
import { guideOf, motionOf } from '../data/guides'
import Exercise3D from './Exercise3D'
import { Modal } from './ui'

/** Ficha completa de un ejercicio: animación y explicación. */
export default function ExerciseSheet({ exercise: e, onClose }: { exercise: Exercise; onClose: () => void }) {
  const g = guideOf(e.id), motion = motionOf(e.id)
  const title = (t: string) => <h3 className="display mb-1.5 mt-4 text-sm font-bold">{t}</h3>
  return (
    <Modal title={e.name} onClose={onClose}>
      <div className="mb-3 flex flex-wrap gap-1.5">{[e.muscle, e.equipment, e.level].filter(Boolean).map((t) => <span key={t} className="chip">{t}</span>)}</div>
      {motion ? <Exercise3D motion={motion} muscles={[e.muscle]} label={e.name} /> : <p className="rounded-xl bg-soft p-4 text-mute">Los ejercicios propios no tienen animación.</p>}
      {e.cue && <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 font-semibold text-brand">Clave: {e.cue}</p>}
      {g && (
        <>
          <p className="mt-3 text-mute">Músculo principal: <b className="text-ink">{e.muscle}</b>{g.secondary !== '—' && <> · También trabaja: {g.secondary}</>}</p>
          {title('Posición inicial')}<p>{g.setup}</p>
          {title('Cómo se hace')}
          <ol className="space-y-1.5">{g.steps.map((s, i) => <li key={s} className="flex gap-2.5"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand text-[11px] font-bold text-white">{i + 1}</span><span>{s}.</span></li>)}</ol>
          {title('Respiración')}<p>{g.breath}</p>
          {title('Errores comunes')}
          <ul className="list-disc space-y-1 pl-5">{g.errors.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="mt-4 text-xs text-mute">La animación es una guía orientativa. Ante dolor, frená y avisale a tu profe.</p>
        </>
      )}
    </Modal>
  )
}
