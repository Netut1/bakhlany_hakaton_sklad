import { create } from 'zustand'
import type { Role } from '../config/nav'

// ---- theme ----
type Theme = 'light' | 'dark'
const applyTheme = (t: Theme) => document.documentElement.setAttribute('data-theme', t)
const initTheme = (): Theme => (localStorage.getItem('theme') as Theme) || 'light'
applyTheme(initTheme())

interface ThemeState { theme: Theme; toggle: () => void }
export const useTheme = create<ThemeState>((set, get) => ({
  theme: initTheme(),
  toggle: () => {
    const t: Theme = get().theme === 'light' ? 'dark' : 'light'
    localStorage.setItem('theme', t); applyTheme(t); set({ theme: t })
  },
}))

// ---- auth (mock) ----
export interface User { login: string; role: Role; name: string }
const USERS: Record<string, { pass: string; user: User }> = {
  admin: { pass: 'admin', user: { login: 'admin', role: 'admin', name: 'Администратор' } },
  operator: { pass: 'operator', user: { login: 'operator', role: 'operator', name: 'Оператор' } },
  keeper: { pass: 'keeper', user: { login: 'keeper', role: 'keeper', name: 'Кладовщик' } },
}
interface AuthState { user: User | null; login: (l: string, p: string) => boolean; logout: () => void; changePassword: (oldP: string, newP: string) => string | null }
const PW_KEY = 'wms_pw'
const pwOverride: Record<string, string> = JSON.parse(localStorage.getItem(PW_KEY) || '{}')
const passOf = (login: string) => pwOverride[login] ?? USERS[login].pass
export const useAuth = create<AuthState>((set, get) => ({
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  login: (l, p) => {
    const u = USERS[l.trim().toLowerCase()]
    if (!u || passOf(u.user.login) !== p) return false
    localStorage.setItem('user', JSON.stringify(u.user)); set({ user: u.user }); return true
  },
  logout: () => { localStorage.removeItem('user'); set({ user: null }) },
  // mock: пароль хранится только в localStorage; вместо этого позже будет запрос к API
  changePassword: (oldP, newP) => {
    const u = get().user
    if (!u) return 'Нет активной сессии'
    if (passOf(u.login) !== oldP) return 'Текущий пароль указан неверно'
    if (newP.length < 4) return 'Новый пароль: не менее 4 символов'
    if (newP === oldP) return 'Новый пароль совпадает с текущим'
    pwOverride[u.login] = newP; localStorage.setItem(PW_KEY, JSON.stringify(pwOverride)); return null
  },
}))

// ---- toast ----
export interface ToastMsg { id: number; text: string; kind: 'ok' | 'err' | 'info' }
interface ToastState { items: ToastMsg[]; push: (text: string, kind?: ToastMsg['kind']) => void }
let tid = 0
export const useToast = create<ToastState>((set) => ({
  items: [],
  push: (text, kind = 'info') => {
    const id = ++tid
    set((s) => ({ items: [...s.items, { id, text, kind }] }))
    setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 3500)
  },
}))

// ---- UI: выбранная ячейка и поисковый запрос (общие для Topbar, карты и панелей) ----
interface UiState { query: string; cell: string; setQuery: (q: string) => void; setCell: (c: string) => void }
export const useUi = create<UiState>((set) => ({
  query: '', cell: 'A-1-1',
  setQuery: (query) => set({ query }),
  setCell: (cell) => set({ cell }),
}))

// ---- Результат сканирования в контексте задания (карточка читает, экран сканирования пишет) ----
export type ScanStatus = 'idle' | 'ok' | 'mismatch' | 'unknown'
interface ScanState { taskId: number | null; code: string; status: ScanStatus; message: string; patch: (p: Partial<ScanState>) => void; reset: () => void }
export const useScan = create<ScanState>((set) => ({
  taskId: null, code: '', status: 'idle', message: '',
  patch: (p) => set(p),
  reset: () => set({ taskId: null, code: '', status: 'idle', message: '' }),
}))
