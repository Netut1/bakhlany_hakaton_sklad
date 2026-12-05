import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Sidebar } from '../components/Sidebar'
import { Bell_, ProfileMenu, ThemeToggle } from '../components/Topbar'
import { NAV } from '../config/nav'
import { useNav, useSync, useWms } from '../module/hooks'

export default function MobileLayout() {
  const [open, setOpen] = useState(false)
  useSync()
  const ready = useWms((s) => s.ready), error = useWms((s) => s.error)
  const navItems = useNav()
  const { pathname } = useLocation()
  const newCount = useWms((s) => s.tasks.filter((t) => t.status === 'waiting' || t.status === 'planned').length)
  const title = pathname.endsWith('/result') ? 'Результат'
    : /^\/m\/tasks\/\d+/.test(pathname) ? `Задание #${pathname.split('/')[3]}`
    : NAV.keeper.find((i) => pathname.startsWith(i.to))?.label ?? 'Задания'
  return (
    // на десктопе — рамка 390×844, на телефоне — во весь экран
    <div className="grid h-full place-items-center bg-bg sm:p-6">
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-bg sm:h-[844px] sm:max-h-full sm:w-[390px] sm:rounded-[32px] sm:border-[8px] sm:border-fg/80 sm:shadow-card">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-card px-3">
          <button onClick={() => setOpen(true)} aria-label="Меню" className="grid h-12 w-12 place-items-center rounded-xl hover:bg-accent"><Menu size={24} /></button>
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          <ThemeToggle /><Bell_ count={newCount} /><ProfileMenu />
        </header>
        <main className="flex-1 overflow-y-auto p-4">{ready ? <Outlet /> : error ? <p className="text-danger">Не удалось загрузить данные: {error}</p> : <p className="text-muted">Загрузка…</p>}</main>

        {open && (
          <div className="absolute inset-0 z-30 flex">
            <Sidebar items={navItems} onNavigate={() => setOpen(false)} className="w-72 shadow-card" />
            <button className="flex-1 bg-black/40" onClick={() => setOpen(false)} aria-label="Закрыть">
              <X className="m-4 text-white" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
