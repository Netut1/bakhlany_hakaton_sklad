import { NavLink } from 'react-router-dom'
import type { NavItem } from '../config/nav'
import { Logo } from './ui'

interface Props { items: NavItem[]; collapsed?: boolean; onNavigate?: () => void; className?: string }

export function Sidebar({ items, collapsed, onNavigate, className = '' }: Props) {
  return (
    <aside className={`flex shrink-0 flex-col bg-side text-white transition-[width] duration-200 ${collapsed ? 'w-[72px]' : 'w-60'} ${className}`}>
      <div className="flex h-16 items-center px-4"><Logo light compact={collapsed} /></div>
      <nav className="flex flex-col gap-1 px-3 pt-2">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={onNavigate} title={label}
            className={({ isActive }) =>
              `flex h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors ${
                isActive ? 'bg-accent text-on-accent' : 'text-white/90 hover:bg-side-h'} ${collapsed ? 'justify-center' : ''}`}>
            <Icon size={22} className="shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
