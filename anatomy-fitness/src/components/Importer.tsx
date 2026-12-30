import { useState } from 'react'
import { FileUp, AlertTriangle, ChevronDown } from 'lucide-react'
import { useStore } from '../data/store'
import { parseWorkbooks, type ImportResult, type Rows } from '../lib/importExcel'
import { money, periodLabel } from '../lib/format'
import { Button, Card, Confirm, Modal } from './ui'

async function readAll(file: File) {
  const { default: read, readSheetNames } = await import('read-excel-file')
  const out: Record<string, Rows> = {}
  for (const sheet of await readSheetNames(file)) out[sheet] = (await read(file, { sheet })) as Rows
  return out
}

export function Importer() {
  const { update, toast, setPeriod } = useStore()
  const [fees, setFees] = useState<File>()
  const [att, setAtt] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<ImportResult | null>(null)
  const [open, setOpen] = useState('')
  const [asking, setAsking] = useState(false)

  const analyze = async () => {
    if (!fees) return toast('Elegí el Excel de ingresos y egresos', 'error')
    setBusy(true)
    try {
      const year = Number(fees.name.match(/20\d\d/)?.[0] ?? 2026)
      const r = parseWorkbooks(await readAll(fees), att ? await readAll(att) : null, year)
      if (!r.months.length) toast('No se encontraron meses con datos', 'error'); else setRes(r)
    } catch { toast('No se pudo leer el archivo. ¿Es un .xlsx?', 'error') }
    setBusy(false)
  }
  const confirm = () => {
    const r = res!
    update((d) => ({
      ...d, students: r.students, charges: r.charges, payments: r.payments, incomes: r.incomes, expenses: r.expenses,
      plans: d.plans.map((p) => ({ ...p, price: r.plans.find((x) => x.id === p.id)?.price ?? p.price })),
      routines: d.routines.map((x) => ({ ...x, studentIds: [] })),
      settings: { ...d.settings,
        methods: [...new Set([...d.settings.methods, ...r.payments.map((p) => p.method).filter((m) => m !== 'Sin especificar')])],
        expenseCategories: [...new Set([...d.settings.expenseCategories, ...r.expenses.map((e) => e.category)])] },
    }))
    setPeriod(r.months[r.months.length - 1].period); setRes(null); toast(`Importación lista: ${r.students.length} alumnos`)
  }
  const groups = res ? Object.entries(res.issues.reduce<Record<string, ImportResult['issues']>>((a, i) => ({ ...a, [i.type]: [...(a[i.type] ?? []), i] }), {})).sort((a, b) => b[1].length - a[1].length) : []
  const picker = (label: string, file: File | undefined, set: (f?: File) => void) => (
    <label className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong p-3 transition hover:border-brand hover:bg-soft">
      <FileUp size={18} className="shrink-0 text-brand" /><span className="min-w-0"><span className="block font-semibold">{label}</span><span className="block truncate text-xs text-mute">{file?.name ?? 'Elegir archivo .xlsx'}</span></span>
      <input type="file" accept=".xlsx" className="sr-only" aria-label={label} onChange={(e) => set(e.target.files?.[0])} />
    </label>
  )

  return (
    <Card title="Importar desde Excel" className="lg:col-span-2">
      <p className="mb-3 text-mute">Los archivos se leen en este dispositivo. Vas a revisar todo antes de confirmar.</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">{picker('Ingresos y egresos', fees, setFees)}{picker('Asistencia (opcional)', att, setAtt)}<Button onClick={analyze} disabled={busy}>{busy ? 'Leyendo…' : 'Analizar'}</Button></div>
      {res && !asking && (
        <Modal title="Revisar antes de importar" onClose={() => setRes(null)} footer={<><Button variant="ghost" onClick={() => setRes(null)}>Cancelar</Button><Button onClick={() => setAsking(true)}>Importar</Button></>}>
          <div className="grid grid-cols-3 gap-2 text-center">{[['Alumnos', res.students.length], ['Pagos', res.payments.length], ['Gastos', res.expenses.length]].map(([l, v]) => <div key={l} className="rounded-xl bg-soft p-3"><p className="display num text-xl font-extrabold">{v}</p><p className="text-xs text-mute">{l}</p></div>)}</div>
          <div className="mt-4 overflow-x-auto"><table className="num w-full text-right text-[13px]"><thead className="text-mute"><tr><th className="py-1 text-left font-medium">Mes</th><th className="font-medium">Cuotas</th><th className="font-medium">Cobrado</th><th className="font-medium">Gastos</th></tr></thead><tbody>{res.months.map((m) => <tr key={m.period} className="border-t border-line"><td className="py-1.5 text-left">{periodLabel(m.period)}</td><td>{m.students}</td><td>{money(m.collected)}</td><td>{money(m.expenses)}</td></tr>)}</tbody></table></div>
          <h3 className="display mb-2 mt-5 flex items-center gap-2 font-bold"><AlertTriangle size={16} className="text-warn" />{res.issues.length} puntos para revisar</h3>
          {[...groups, ...(res.onlyAttendance.length ? [['En asistencia pero sin cuota (no se importan)', res.onlyAttendance.map((n) => ({ type: '', where: n, detail: '' }))] as (typeof groups)[number]] : [])].map(([type, list]) => (
            <div key={type} className="border-t border-line">
              <button type="button" onClick={() => setOpen(open === type ? '' : type)} className="flex w-full items-center gap-2 py-2 text-left"><span>{type}</span><b className="num ml-auto">{list.length}</b><ChevronDown size={15} className={`transition ${open === type ? 'rotate-180' : ''}`} /></button>
              {open === type && <ul className="mb-2 max-h-48 overflow-y-auto rounded-lg bg-soft p-2 text-xs">{list.map((i, k) => <li key={k} className="py-1">{i.where}{i.detail && <span className="text-mute"> · {i.detail}</span>}</li>)}</ul>}
            </div>
          ))}
        </Modal>
      )}
      {asking && <Confirm title="Reemplazar datos" text="Los alumnos, cuotas, pagos, ingresos y gastos actuales se reemplazan por los del Excel. Las rutinas quedan sin alumnos asignados." label="Reemplazar" onClose={() => setAsking(false)} onConfirm={confirm} />}
    </Card>
  )
}
