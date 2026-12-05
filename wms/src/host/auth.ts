import type { User } from '../module'

/** Демо-авторизация ХОСТА (не часть модуля). В реальной системе здесь SSO / бэкенд */
const USERS: Record<string, { pass: string; user: User }> = {
  admin: { pass: 'admin', user: { login: 'admin', role: 'admin', name: 'Администратор' } },
  operator: { pass: 'operator', user: { login: 'operator', role: 'operator', name: 'Оператор' } },
  keeper: { pass: 'keeper', user: { login: 'keeper', role: 'keeper', name: 'Кладовщик' } },
}
const SESSION = 'wms_host_user', PW = 'wms_host_pw'
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T } catch { return d } }
const overrides = read<Record<string, string>>(PW, {})
const passOf = (login: string) => overrides[login] ?? USERS[login].pass

export const hostAuth = {
  restore: (): User | null => read<User | null>(SESSION, null),
  login(login: string, pass: string): User | null {
    const u = USERS[login.trim().toLowerCase()]
    if (!u || passOf(u.user.login) !== pass) return null
    localStorage.setItem(SESSION, JSON.stringify(u.user)); return u.user
  },
  logout: () => localStorage.removeItem(SESSION),
  changePassword(login: string, oldP: string, newP: string): string | null {
    if (passOf(login) !== oldP) return 'Текущий пароль указан неверно'
    if (newP.length < 4) return 'Новый пароль: не менее 4 символов'
    if (newP === oldP) return 'Новый пароль совпадает с текущим'
    overrides[login] = newP; localStorage.setItem(PW, JSON.stringify(overrides)); return null
  },
}
