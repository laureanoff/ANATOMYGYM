import type { Exercise } from '../data/exercises'
import type { Routine } from '../data/routines'
import { save } from './export'
import logo from '../assets/logo.png'
import { guideOf, motionOf } from '../data/guides'

export async function routinePdf(r: Routine, find: (id: string) => Exercise | undefined, gym: { name: string; teacher: string; phone: string; logo: string }, student?: string, withGuide = false) {
  const [{ jsPDF }, { default: table }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight()
  // Encabezado negro con franja roja
  doc.setFillColor(12, 12, 14); doc.rect(0, 0, W, 38, 'F')
  doc.setFillColor(216, 20, 28); doc.triangle(W - 48, 0, W, 0, W, 38, 'F'); doc.triangle(W - 48, 0, W, 38, W - 62, 38, 'F')
  doc.setFillColor(255, 255, 255); doc.roundedRect(12, 7, 24, 24, 3, 3, 'F')
  try { doc.addImage(gym.logo || logo, 13.5, 8.5, 21, 21) } catch { /* formato de logo no compatible */ }
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(gym.name.toUpperCase(), 42, 17)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`Plan de entrenamiento · ${gym.teacher}`, 42, 24)
  doc.setTextColor(17, 17, 19); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(r.name, 14, 51)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100, 100, 108)
  doc.text([student && `Alumno: ${student}`, `Objetivo: ${r.goal}`, `Nivel: ${r.level}`, `${r.days.length} ${r.days.length === 1 ? 'día' : 'días'}`].filter(Boolean).join('   ·   '), 14, 58)
  let y = 64
  if (r.notes) { const lines = doc.splitTextToSize(r.notes, W - 28); doc.text(lines, 14, y); y += lines.length * 5 + 2 }
  r.days.forEach((d) => {
    if (y > H - 50) { doc.addPage(); y = 16 }
    doc.setFillColor(216, 20, 28); doc.rect(14, y, 2.5, 7, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(17, 17, 19); doc.text(d.name, 19, y + 5.3)
    table(doc, {
      startY: y + 10, margin: { left: 14, right: 14, bottom: 18 },
      head: [['#', 'Ejercicio', 'Series', 'Reps', 'Pausa', 'Peso / anotaciones']],
      body: d.items.map((it, i) => { const e = find(it.exerciseId); return [i + 1, `${e?.name ?? 'Ejercicio'}\n${it.note || e?.cue || ''}`, it.sets, it.reps, it.rest, ''] }),
      headStyles: { fillColor: [12, 12, 14], fontSize: 8.5 }, styles: { fontSize: 9, cellPadding: 2.4, valign: 'middle', lineColor: [225, 225, 229], lineWidth: 0.2 },
      columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 1: { cellWidth: 78 }, 2: { cellWidth: 15, halign: 'center' }, 3: { cellWidth: 22, halign: 'center' }, 4: { cellWidth: 16, halign: 'center' } },
      rowPageBreak: 'avoid',
    })
    y = (doc as any).lastAutoTable.finalY + 9
  })
  if (withGuide) await guidePages(doc, r, find)
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140); doc.text(`${gym.name} · ${gym.phone}`, 14, H - 8); doc.text(`${i} / ${n}`, W - 14, H - 8, { align: 'right' }) }
  const slug = `${r.name} ${student ?? ''}`.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-')
  return save(doc.output('blob'), `Rutina-${slug}.pdf`)
}

/** Anexo: cada ejercicio una sola vez, con sus imágenes y explicación. */
async function guidePages(doc: import('jspdf').jsPDF, r: Routine, find: (id: string) => Exercise | undefined) {
  const { stills } = await import('../three/scene')
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight()
  const ids = [...new Set(r.days.flatMap((d) => d.items.map((i) => i.exerciseId)))].filter((id) => guideOf(id) && find(id))
  if (!ids.length) return
  let y = H
  const text = (t: string, x: number, width: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    const lines: string[] = doc.splitTextToSize(t, width)
    doc.text(lines, x, y); y += lines.length * 4.2
  }
  for (const id of ids) {
    const e = find(id)!, g = guideOf(id)!
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    const body = [`Posición: ${g.setup}`, ...g.steps.map((s, i) => `${i + 1}. ${s}.`), `Respiración: ${g.breath}`, `Evitá: ${g.errors.join(' · ')}.`]
    const height = 5 + 40 + 5 + body.reduce((a, t) => a + doc.splitTextToSize(t, W - 28).length * 4.2, 0)
    if (y + 6 + height > H - 10) { doc.addPage(); y = 18 } else y += 6
    doc.setFillColor(216, 20, 28); doc.rect(14, y - 5, 2.5, 7, 'F')
    doc.setTextColor(17, 17, 19); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(e.name, 19, y)
    y += 5
    const img = stills(motionOf(id)!, [e.muscle])
    if (img) {
      const w = 48, h = (w * 400) / 480
      img.forEach((src, i) => { doc.addImage(src, 'JPEG', 14 + i * (w + 3), y, w, h); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255); doc.text(i ? 'FINAL' : 'INICIO', 16 + i * (w + 3), y + h - 2) })
      y += h + 5
    }
    doc.setFontSize(9); doc.setTextColor(40, 40, 46)
    body.forEach((t) => text(t, 14, W - 28))
    y += 2
    await new Promise((ok) => setTimeout(ok)) // deja respirar a la interfaz entre imágenes
  }
}
