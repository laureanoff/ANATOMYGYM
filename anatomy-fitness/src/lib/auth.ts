/* Usuario fijo del panel: se ingresa como PROFE o ADMIN (es la misma cuenta).
   - Con Supabase, la contraseña la valida el servidor.
   - Sin Supabase (demo), es solo un bloqueo de pantalla de este navegador. */
export const USERS = ['PROFE', 'ADMIN']
export const DEFAULT_PASSWORD = 'anatomy2026'
export const ADMIN_EMAIL: string = import.meta.env?.VITE_ADMIN_EMAIL || 'profe@anatomyfitness.app'
export const MIN_PASSWORD = 8
export const isAdminUser = (u: string) => USERS.includes(u.trim().toUpperCase())
export const emailFor = (u: string) => (isAdminUser(u) ? ADMIN_EMAIL : u.trim())

const PASS = 'anatomy-auth', SESSION = 'anatomy-session'
const get = (s: 'localStorage' | 'sessionStorage', k: string) => { try { return window[s].getItem(k) } catch { return null } }
const put = (s: 'localStorage' | 'sessionStorage', k: string, v: string | null) => { try { v === null ? window[s].removeItem(k) : window[s].setItem(k, v) } catch { /* sin almacenamiento */ } }

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), (x) => x.toString(16).padStart(2, '0')).join('')
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 120_000 }, key, 256))
}
export const local = {
  isDefault: () => !get('localStorage', PASS),
  async check(password: string) {
    const raw = get('localStorage', PASS)
    if (!raw) return password === DEFAULT_PASSWORD
    const { salt, hash } = JSON.parse(raw)
    return (await derive(password, salt)) === hash
  },
  async change(password: string) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
    put('localStorage', PASS, JSON.stringify({ salt, hash: await derive(password, salt) }))
  },
  logged: () => Boolean(get('localStorage', SESSION) || get('sessionStorage', SESSION)),
  start(keep: boolean) { put(keep ? 'localStorage' : 'sessionStorage', SESSION, '1') },
  end() { put('localStorage', SESSION, null); put('sessionStorage', SESSION, null) },
}
