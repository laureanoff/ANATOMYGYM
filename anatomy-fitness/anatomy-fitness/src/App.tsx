import { useEffect, useState } from 'react'
import { LayoutDashboard, Users, Wallet, TrendingUp, TrendingDown, BarChart3, Settings as Cog, Dumbbell, PanelLeftClose, PanelLeftOpen, Menu, ChevronLeft, ChevronRight, Sun, Moon, Plus } from 'lucide-react'
import logo from './assets/logo.png'
import { useStore } from './data/store'
import { MONTHS, shiftPeriod, REMOTE, TODAY } from './lib/format'
import { Toasts, IconButton, Button } from './components/ui'
import { Backdrop } from './components/Backdrop'
import Routines from './pages/Routines'
import Login from './components/Login'
import { LogOut } from 'lucide-react'
import { PaymentForm } from './components/forms'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import Fees from './pages/Fees'
import { Incomes, Expenses } from './pages/Movements'
import Stats from './pages/Stats'
import Config from './pages/Config'

const NAV = [
  { id: 'inicio', label: 'Inicio', icon: LayoutDashboard, page: Dashboard },
  { id: 'alumnos', label: 'Alumnos', icon: Users, page: Students },
  { id: 'rutinas', label: 'Rutinas', icon: Dumbbell, page: Routines },
  { id: 'cuotas', label: 'Cuotas y pagos', icon: Wallet, page: Fees },
  { id: 'ingresos', label: 'Ingresos', icon: TrendingUp, page: Incomes },
  { id: 'egresos', label: 'Egresos', icon: TrendingDown, page: Expenses },
  { id: 'estadisticas', label: 'Estadísticas', icon: BarChart3, page: Stats },
  { id: 'configuracion', label: 'Configuración', icon: Cog, page: Config },
]
const fromHash = () => NAV.find((n) => n.id === location.hash.slice(1))?.id ?? 'inicio'

export default function App() {
  const { db, period, setPeriod, status, signOut } = useStore()
  const [route, setRoute] = useState(fromHash)
  const [loading, setLoading] = useState(true)
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [paying, setPaying] = useState(false)
  const [theme, setTheme] = useState('dark')

  useEffect(() => { const h = () => setRoute(fromHash()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  useEffect(() => { setLoading(true); window.scrollTo(0, 0); const t = setTimeout(() => setLoading(false), 260); return () => clearTimeout(t) }, [route])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  const go = (id: string) => { setDrawer(false); setRoute(id); try { history.replaceState(null, '', '#' + id) } catch { /* vista embebida */ } }
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const current = NAV.find((n) => n.id === route)!
  const Page = current.page
  const years = Array.from({ length: +TODAY.slice(0, 4) - 2023 }, (_, i) => String(2025 + i))

  if (status !== 'ready') return <><Backdrop /><Login /></>

  const sidebar = (mini: boolean) => (
    <div className="carbon flex h-full flex-col overflow-y-auto border-r border-white/10 p-3 text-white">
      <div className={`mb-5 flex items-center gap-3 px-1 pt-1 ${mini ? 'justify-center' : ''}`}>
        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5"><img src={db.settings.logo || logo} alt="Logo" className="h-full w-full object-contain" /></span>
        {!mini && <div className="min-w-0 leading-tight"><p className="display truncate text-[15px] font-extrabold uppercase">{db.settings.gymName}</p><p className="text-xs text-white/50">Panel de gestión</p></div>}
      </div>
      <nav className="relative flex flex-1 flex-col gap-1">
        <i aria-hidden className="absolute inset-x-0 top-0 h-11 rounded-xl bg-gradient-to-r from-[#d8141c] to-[#d8141c]/15 shadow-[0_10px_30px_-10px_#d8141c] transition-transform duration-300 ease-[cubic-bezier(.3,1.3,.5,1)]" style={{ transform: `translateY(${NAV.findIndex((n) => n.id === route) * 48}px)` }} />
        {NAV.map((n) => {
          const on = n.id === route
          return (
            <button type="button" key={n.id} onClick={() => go(n.id)} title={n.label} aria-current={on ? 'page' : undefined}
              className={`group relative flex h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left font-medium transition ${mini ? 'justify-center' : ''} ${on ? 'text-white' : 'text-white/55 hover:bg-white/5 hover:text-white'}`}>
              <n.icon size={18} className={`transition group-hover:scale-110 `} />
              {!mini && n.label}
              {on && !mini && <i className="live ml-auto !bg-white" />}
            </button>
          )
        })}
      </nav>
      <div className={`flex items-center gap-3 border-t border-white/10 pt-3 ${mini ? 'justify-center' : 'px-1'}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#d8141c] text-xs font-bold">{db.settings.teacher.slice(0, 2).toUpperCase()}</span>
        {!mini && <div className="min-w-0 leading-tight"><p className="truncate font-semibold">{db.settings.teacher}</p><p className="text-xs text-white/50">Administradora</p></div>}
        </div>
      <button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={signOut} className={`mt-2 flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-white/60 transition hover:bg-white/10 hover:text-white ${mini ? 'justify-center' : ''}`}><LogOut size={18} />{!mini && 'Cerrar sesión'}</button>
    </div>
  )

  return (
    <div className="flex min-h-full">
      <Backdrop />
      <aside className={`sticky top-0 hidden h-screen shrink-0 transition-[width] duration-300 lg:block ${collapsed ? 'w-[76px]' : 'w-60'}`}>{sidebar(collapsed)}</aside>
      {drawer && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setDrawer(false)} style={{ animation: 'fade .2s' }}>
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()} style={{ animation: 'slide .25s ease', paddingTop: 'env(safe-area-inset-top,0px)', background: '#0b0b0e' }}>{sidebar(false)}</div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky z-20 border-b border-line bg-bg/60 backdrop-blur-xl" style={{ top: 'env(safe-area-inset-top,0px)' }}>
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
            <div className="lg:hidden"><IconButton icon={Menu} label="Abrir menú" onClick={() => setDrawer(true)} /></div>
            <div className="hidden lg:block"><IconButton icon={collapsed ? PanelLeftOpen : PanelLeftClose} label="Contraer menú" onClick={() => setCollapsed(!collapsed)} /></div>
            <span className="hidden font-semibold sm:inline">{current.label}</span>
            {!REMOTE && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-mute">Demo</span>}
            <div className="ml-auto flex items-center gap-1">
              <IconButton icon={ChevronLeft} label="Mes anterior" disabled={period <= '2025-01'} onClick={() => setPeriod(shiftPeriod(period, -1))} />
              <select aria-label="Mes" className="input !w-auto !py-1.5 !pl-2 !pr-1 font-semibold" value={period.slice(5)} onChange={(e) => setPeriod(`${period.slice(0, 4)}-${e.target.value}`)}>{MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select>
              <select aria-label="Año" className="input !w-auto !py-1.5 !pl-2 !pr-1 font-semibold" value={period.slice(0, 4)} onChange={(e) => setPeriod(`${e.target.value}-${period.slice(5)}`)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
              <IconButton icon={ChevronRight} label="Mes siguiente" disabled={period >= `${years[years.length - 1]}-12`} onClick={() => setPeriod(shiftPeriod(period, 1))} />
              <span className="hidden sm:inline-flex"><IconButton icon={theme === 'dark' ? Sun : Moon} label="Cambiar tema" onClick={toggleTheme} /></span>
              <Button icon={Plus} onClick={() => setPaying(true)} className="ml-1"><span className="hidden md:inline">Registrar pago</span></Button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-12">
          {loading
            ? <div className="space-y-4" aria-label="Cargando"><div className="skeleton h-10 w-56" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div><div className="skeleton h-80" /></div>
            : <div key={route} className="rise space-y-5"><Page go={go} /></div>}
        </main>
      </div>
      <nav aria-label="Accesos rápidos" className="carbon fixed inset-x-3 z-20 flex justify-around rounded-2xl border border-white/10 p-1.5 shadow-2xl lg:hidden" style={{ bottom: 'calc(env(safe-area-inset-bottom,0px) + 10px)' }}>
        {['inicio', 'alumnos', 'cuotas', 'rutinas'].map((id) => { const n = NAV.find((x) => x.id === id)!; const on = id === route; return (
          <button type="button" key={id} onClick={() => go(id)} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition active:scale-90 ${on ? 'bg-gradient-to-br from-[#ff333d] to-[#bd0a12] text-white' : 'text-white/55'}`}><n.icon size={18} />{n.label.split(' ')[0]}</button>) })}
        <button type="button" onClick={() => setDrawer(true)} className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold text-white/55"><Menu size={18} />Más</button>
      </nav>
      {paying && <PaymentForm onClose={() => setPaying(false)} />}
      <Toasts />
    </div>
  )
}
