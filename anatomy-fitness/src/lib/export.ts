export interface Sheet { title: string; head: string[]; rows: (string | number)[][] }

export async function save(blob: Blob, filename: string): Promise<boolean> {
  // Dentro de la vista compartida de Claude la descarga pasa por su API; en Vercel es un enlace normal.
  const claude = (window as any).claude
  if (claude?.use) {
    const d = await claude.use('downloads')
    if (!d) return false
    try { await d.save({ filename, data: blob }); return true } catch { return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return true
}

export async function toExcel(sheets: Sheet[], filename: string) {
  const { default: write } = await import('write-excel-file')
  const data = sheets.map((s) => [
    s.head.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...s.rows.map((r) => r.map((value) => (typeof value === 'number' ? { value, type: Number, format: '#,##0' } : { value: String(value), type: String }))),
  ])
  const blob = await (write as any)(data, { sheets: sheets.map((s) => s.title.slice(0, 31)), columns: sheets.map((s) => s.head.map(() => ({ width: 22 }))) })
  return save(blob, `${filename}.xlsx`)
}

export async function toPdf(sheets: Sheet[], title: string, filename: string) {
  const [{ jsPDF }, { default: table }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  doc.setFontSize(15); doc.text(title, 14, 16)
  let y = 22
  for (const s of sheets) {
    table(doc, { startY: y, head: [s.head], body: s.rows.map((r) => r.map((v) => (typeof v === 'number' ? v.toLocaleString('es-AR') : v))), headStyles: { fillColor: [17, 17, 19] }, styles: { fontSize: 8.5 } })
    y = (doc as any).lastAutoTable.finalY + 8
  }
  return save(doc.output('blob'), `${filename}.pdf`)
}
