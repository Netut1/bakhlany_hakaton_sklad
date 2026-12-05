import { useState, type KeyboardEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Menu, Search, Bell, Sun, Moon, ChevronDown, Home, LogOut, Settings } from 'lucide-react'
import { useAuth, useConfig, useTheme, useUi } from '../module/hooks'
import { useWms } from '../module/hooks'
import { ROLE_LABEL } from '../config/nav'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme()
  return (
    <button onClick={toggle} title="Сменить тему" aria-label="Сменить тему"
      className={`grid h-10 w-10 place-items-center rounded-xl border border-line bg-card text-fg hover:bg-accent ${className}`}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

export function ProfileMenu({ onSettings }: { onSettings?: () => void }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  if (!user) return null
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl px-1 py-1 hover:bg-accent">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-xs font-bold text-white">
          {user.name.slice(0, 2).toUpperCase()}
        </span>
        <span className="hidden text-sm font-medium sm:block">{ROLE_LABEL[user.role]}</span>
        <ChevronDown size={16} className="hidden text-muted sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-52 rounded-xl border border-line bg-card p-1 shadow-card" onMouseLeave={() => setOpen(false)}>
          <div className="px-3 py-2 text-xs text-muted">Вы вошли как {user.login}</div>
          {onSettings && (
            <button onClick={() => { setOpen(false); onSettings() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent">
              <Settings size={16} /> Настройки
            </button>
          )}
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger-bg">
            <LogOut size={16} /> Выйти
          </button>
        </div>
      )}
    </div>
  )
}

export function Bell_({ count = 0 }: { count?: number }) {
  return (
    <button className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-accent" aria-label="Уведомления">
      <Bell size={20} className="text-primary" />
      {count > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{count}</span>}
    </button>
  )
}

interface Props { onMenu: () => void; onSettings?: () => void; withSearch?: boolean }
export function Topbar({ onMenu, onSettings, withSearch }: Props) {
  const { query, setQuery, setCell } = useUi()
  const cfg = useConfig()
  const nav = useNavigate(), { pathname } = useLocation()
  const locations = useWms((s) => s.locations)
  const waiting = useWms((s) => s.tasks.filter((t) => t.status === 'waiting').length)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return
    const hit = locations.find((l) => l.id.toLowerCase() === query.trim().toLowerCase())
    if (hit) setCell(hit.id)
    if (pathname !== '/' && pathname !== '/map') nav('/')
  }
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-card px-4">
      <button onClick={onMenu} aria-label="Меню" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-accent"><Menu size={22} /></button>
      {withSearch && (
        <>
          <button className="hidden h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium md:flex">
            <Home size={16} /> {cfg.warehouseName ?? 'Основной склад'} <ChevronDown size={16} className="text-muted" />
          </button>
          <label className="relative max-w-xl flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} placeholder="Найти товар или ячейку…"
              className="h-10 w-full rounded-xl border border-line bg-card pl-10 pr-3 text-sm outline-none placeholder:text-muted focus:border-primary" />
          </label>
        </>
      )}
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        {onSettings && (
          <button onClick={onSettings} title="Настройки" aria-label="Настройки" className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-card hover:bg-accent"><Settings size={18} /></button>
        )}
        {withSearch && <Bell_ count={waiting} />}
        <ProfileMenu onSettings={onSettings} />
      </div>
    </header>
  )
}
