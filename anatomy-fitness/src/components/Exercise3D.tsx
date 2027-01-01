import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import type { Muscle } from '../data/exercises'

/* Animación 3D: arrastrar para girar. three.js se descarga recién al abrir una ficha. */
export default function Exercise3D({ motion, muscles, label }: { motion: string; muscles: Muscle[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef({ t: 0, angle: 65, elevation: 12, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches, speed: 1, base: 65 })
  const [playing, setPlaying] = useState(state.current.playing)
  const [speed, setSpeed] = useState(1)
  const [status, setStatus] = useState<'cargando' | 'listo' | 'error'>('cargando')

  useEffect(() => {
    let raf = 0, alive = true, clean = () => {}
    setStatus('cargando')
    import('../three/scene').then(({ createViewer, MOTIONS }) => {
      const el = canvas.current
      if (!alive || !el) return
      const viewer = createViewer(el, motion, muscles)
      if (!viewer) return setStatus('error')
      const s = state.current
      s.base = s.angle = MOTIONS[motion].view ?? 65; s.elevation = 12; s.t = 0
      const ro = new ResizeObserver(() => viewer.resize(el.clientWidth, el.clientHeight))
      ro.observe(el); viewer.resize(el.clientWidth, el.clientHeight)
      let last = performance.now()
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now
        if (s.playing) s.t = (s.t + (dt * s.speed) / MOTIONS[motion].dur) % 1
        viewer.draw(s.t, s.angle, s.elevation)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      setStatus('listo')
      clean = () => { ro.disconnect(); viewer.dispose() }
    }).catch(() => alive && setStatus('error'))
    return () => { alive = false; cancelAnimationFrame(raf); clean() }
  }, [motion, muscles.join()])

  const drag = (e: React.PointerEvent) => {
    if (e.buttons !== 1) return
    const s = state.current
    s.angle -= e.movementX * 0.6
    s.elevation = Math.max(-5, Math.min(70, s.elevation + e.movementY * 0.35))
  }
  const toggle = () => { state.current.playing = !state.current.playing; setPlaying(state.current.playing) }
  const slow = () => { const n = speed === 1 ? 0.5 : 1; state.current.speed = n; setSpeed(n) }
  const look = (angle: number) => { state.current.angle = angle; state.current.elevation = 12 }
  const chip = 'rounded-lg bg-black/55 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-black/80'
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-line bg-[#121317]">
        <canvas key={motion} ref={canvas} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} className="block aspect-[5/4] w-full cursor-grab touch-none active:cursor-grabbing" aria-label={`Animación 3D: ${label}`} role="img" />
        {status === 'cargando' && <div className="skeleton absolute inset-0" />}
        {status === 'error' && <p className="absolute inset-0 grid place-items-center p-6 text-center text-white/70">Este dispositivo no pudo mostrar la animación 3D. Los pasos están abajo.</p>}
        {status === 'listo' && <p className="pointer-events-none absolute left-3 top-2 text-[11px] font-semibold text-white/50">Arrastrá para girar</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button type="button" className={chip} onClick={toggle} aria-label={playing ? 'Pausar' : 'Reproducir'}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
        <button type="button" className={chip} onClick={slow}>{speed === 1 ? 'Cámara lenta' : 'Velocidad normal'}</button>
        <span className="ml-auto flex gap-1.5">
          <button type="button" className={chip} onClick={() => look(0)}>Frente</button>
          <button type="button" className={chip} onClick={() => look(90)}>Perfil</button>
          <button type="button" className={chip} onClick={() => look(state.current.base)} aria-label="Vista inicial"><RotateCcw size={14} /></button>
        </span>
      </div>
    </div>
  )
}
