import { useState } from 'react'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import logo from '../assets/logo.png'
import { useStore } from '../data/store'
import { Button, Field } from './ui'
import { REMOTE } from '../lib/format'

export default function Login() {
  const { status, signIn, signOut } = useStore()
  const [user, setUser] = useState(''), [password, setPassword] = useState('')
  const [show, setShow] = useState(false), [keep, setKeep] = useState(true)
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('')
    const problem = await signIn(user.trim(), password, keep)
    if (problem) setError(problem)
    setBusy(false)
  }
  return (
    <main className="grid min-h-screen w-full place-items-center p-4">
      <div className="card rise w-full max-w-sm p-6 sm:p-8">
        <img src={logo} alt="Anatomy Fitness" className="mx-auto h-28 w-28 rounded-2xl bg-white p-2 shadow-xl" />
        <h1 className="display mt-4 text-center text-xl font-extrabold uppercase">Anatomy Fitness</h1>
        {status === 'loading' && <div className="skeleton mt-6 h-32" aria-label="Cargando" />}
        {status === 'denied' && <><p className="mt-4 text-center text-mute">Esta cuenta no tiene acceso al panel.</p><Button onClick={signOut} className="mt-4 w-full">Salir</Button></>}
        {status === 'error' && <><p className="mt-4 text-center text-mute">No se pudieron cargar los datos. Revisá la conexión.</p><Button onClick={() => location.reload()} className="mt-4 w-full">Reintentar</Button></>}
        {status === 'signed-out' && (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <Field label="Usuario"><input className="input uppercase placeholder:normal-case" required autoFocus autoComplete="username" autoCapitalize="characters" spellCheck={false} placeholder="PROFE o ADMIN" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
            <Field label="Contraseña"><span className="relative block"><input className="input !pr-10" type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-mute hover:text-ink">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></Field>
            {!REMOTE && <label className="flex cursor-pointer items-center gap-2 text-mute"><input type="checkbox" className="accent-[#d8141c]" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Mantener la sesión en este dispositivo</label>}
            {error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 font-medium text-brand">{error}</p>}
            <Button type="submit" icon={LogIn} disabled={busy} className="w-full">{busy ? 'Ingresando…' : 'Ingresar'}</Button>
          </form>
        )}
      </div>
    </main>
  )
}
