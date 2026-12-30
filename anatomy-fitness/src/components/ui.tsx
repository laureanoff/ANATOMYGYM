import { createPortal } from 'react-dom'
import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { X, CheckCircle2, AlertCircle, Inbox, Search, type LucideIcon } from 'lucide-react'
import { useStore, type FeeState } from '../data/store'
import type { StudentStatus } from '../data/types'

export function Button({ variant = 'primary', icon: Icon, children, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; icon?: LucideIcon }) {
  const v = { primary: 'shine bg-gradient-to-br from-[#ff333d] to-[#bd0a12] text-white hover:brightness-110', ghost: 'bg-card border border-line text-ink hover:bg-soft', danger: 'bg-ink text-bg hover:opacity-90' }[variant]
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold transition active:scale-[.97] ${v} ${className}`}>{Icon && <Icon size={16} />}{children}</button>
}
export function IconButton({ icon: Icon, label, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className="rounded-lg p-2 text-mute transition hover:bg-soft hover:text-ink active:scale-90"><Icon size={16} /></button>
}

export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [n, setN] = useState(value)
  const from = useRef(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(value); return }
    const start = from.current, t0 = performance.now(); let raf = 0
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 700); const cur = start + (value - start) * (1 - (1 - k) ** 3); from.current = cur; setN(cur); if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    const safety = setTimeout(() => { from.current = value; setN(value) }, 900)
    return () => { cancelAnimationFrame(raf); clearTimeout(safety) }
  }, [value])
  return <>{format(n)}</>
}

export const Card = ({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card min-w-0 p-4 sm:p-5 ${className}`}>
    {(title || action) && <header className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="display text-[15px] font-bold">{title}</h2>{action}</header>}
    {children}
  </section>
)

export const PageHeader = ({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="display text-2xl font-extrabold sm:text-[28px]">{title}</h1><p className="mt-1 text-mute">{sub}</p></div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
)

const TONE: Record<FeeState | StudentStatus, string> = {
  'Pagado': 'bg-ok-soft text-ok', 'Pago parcial': 'bg-warn-soft text-warn', 'Pendiente': 'bg-brand-soft text-brand',
  activo: 'bg-ok-soft text-ok', inactivo: 'bg-soft text-mute', suspendido: 'bg-warn-soft text-warn',
}
export const Badge = ({ value }: { value: FeeState | StudentStatus }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${TONE[value]}`}><i className="h-1.5 w-1.5 rounded-full bg-current" />{value === 'Pago parcial' ? 'Parcial' : value}</span>
)
export const Avatar = ({ name }: { name: string }) => (
  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold">{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
)
export const Empty = ({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 px-4 py-12 text-center"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-soft text-mute"><Inbox size={22} /></span><p className="font-semibold">{title}</p><p className="max-w-sm text-mute">{hint}</p>{children}</div>
)
export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <label className="relative block min-w-0 flex-1 basis-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input className="input !pl-9" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} /></label>
)
export const Tabs = <T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) => (
  <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-soft p-1">
    {options.map((o) => <button type="button" key={o} onClick={() => onChange(o)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold capitalize transition ${o === value ? 'bg-gradient-to-br from-[#ff333d] to-[#bd0a12] text-white shadow-md' : 'text-mute hover:text-ink'}`}>{o}</button>)}
  </div>
)

export interface Column<T> { head: string; cell: (r: T) => ReactNode; right?: boolean; primary?: boolean }
/** Tabla en escritorio, tarjetas en el celular. */
export function Table<T>({ cols, rows, keyOf, onRow, empty, pageSize = 12 }: { cols: Column<T>[]; rows: T[]; keyOf: (r: T) => string; onRow?: (r: T) => void; empty: ReactNode; pageSize?: number }) {
  const [limit, setLimit] = useState(pageSize)
  if (!rows.length) return <>{empty}</>
  const shown = rows.slice(0, limit)
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead><tr>{cols.map((c) => <th key={c.head} className={`border-b border-line px-3 py-2 text-xs font-medium text-mute ${c.right ? 'text-right' : ''}`}>{c.head}</th>)}</tr></thead>
          <tbody>{shown.map((r) => <tr key={keyOf(r)} onClick={onRow && (() => onRow(r))} className={`row border-b border-line last:border-0 ${onRow ? 'cursor-pointer' : ''}`}>{cols.map((c) => <td key={c.head} className={`px-3 py-2.5 ${c.right ? 'num text-right' : ''}`}>{c.cell(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {shown.map((r) => (
          <li key={keyOf(r)} onClick={onRow && (() => onRow(r))} className="py-3">
            {cols.filter((c) => c.primary).map((c) => <div key={c.head} className="mb-2 font-semibold">{c.cell(r)}</div>)}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">{cols.filter((c) => !c.primary).map((c) => <div key={c.head} className="min-w-0">{c.head && <dt className="text-[11px] text-mute">{c.head}</dt>}<dd className="num break-words">{c.cell(r)}</dd></div>)}</dl>
          </li>
        ))}
      </ul>
      {rows.length > limit && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-mute"><span>{limit} de {rows.length}</span><Button variant="ghost" onClick={() => setLimit(limit + pageSize * 2)}>Ver más</Button></div>}
    </>
  )
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" style={{ animation: 'fade .18s' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card !bg-solid flex max-h-[90%] w-full max-w-lg flex-col !rounded-b-none sm:!rounded-2xl" style={{ animation: 'pop .24s cubic-bezier(.2,.8,.2,1)', paddingBottom: 'env(safe-area-inset-bottom,0px)' }}>
        <header className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="display text-base font-bold">{title}</h2><IconButton icon={X} label="Cerrar" onClick={onClose} /></header>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
export const Confirm = ({ title, text, label, onConfirm, onClose }: { title: string; text: string; label: string; onConfirm: () => void; onClose: () => void }) => (
  <Modal title={title} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={() => { onConfirm(); onClose() }}>{label}</Button></>}><p className="text-mute">{text}</p></Modal>
)
export const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
  <label className={`block min-w-0 ${wide ? 'sm:col-span-2' : ''}`}><span className="mb-1.5 block text-xs font-semibold text-mute">{label}</span>{children}</label>
)
export function Toasts() {
  const { toasts } = useStore()
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 z-50 flex flex-col gap-2" style={{ bottom: 'calc(env(safe-area-inset-bottom,0px) + 88px)' }}>
      {toasts.map((t) => <div key={t.id} className="card !bg-solid flex items-center gap-2.5 px-4 py-3 font-medium" style={{ animation: 'pop .25s' }}>{t.kind === 'ok' ? <CheckCircle2 size={18} className="text-ok" /> : <AlertCircle size={18} className="text-brand" />}{t.msg}</div>)}
    </div>
  )
}
