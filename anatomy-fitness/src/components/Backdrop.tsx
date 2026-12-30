import { useEffect } from 'react'

/** Fondo vivo (luces, grilla, franjas y grano) y brillo que sigue al cursor sobre las tarjetas. */
export function Backdrop() {
  useEffect(() => {
    let raf = 0
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const card = (e.target as Element).closest?.('.card') as HTMLElement | null
        if (!card) return
        const r = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${e.clientX - r.left}px`); card.style.setProperty('--my', `${e.clientY - r.top}px`)
      })
    }
    addEventListener('pointermove', move, { passive: true })
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div aria-hidden className="backdrop">
      <i className="orb orb-a" /><i className="orb orb-b" /><i className="orb orb-c" />
      <div className="grid-lines" /><div className="stripes" />
      <svg className="ecg" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <path pathLength="100" d="M0 60H180l20-8 18 8h40l14 18 18-70 20 92 16-40h30l22-14 24 14H640l20-8 18 8h40l14 18 18-70 20 92 16-40h30l22-14 24 14h338" />
      </svg>
      <div className="grain" />
    </div>
  )
}
