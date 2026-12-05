import { LayoutGrid, ClipboardList, Boxes, Map, History, Package, Database, MessageSquare, Upload, ScanLine, Mic, Settings, type LucideIcon } from 'lucide-react'

export type Role = 'admin' | 'operator' | 'keeper'
export interface NavItem { to: string; label: string; icon: LucideIcon }

export const NAV: Record<Role, NavItem[]> = {
  operator: [
    { to: '/', label: 'Обзор', icon: LayoutGrid },
    { to: '/tasks', label: 'Задания', icon: ClipboardList },
    { to: '/stock', label: 'Остатки', icon: Boxes },
    { to: '/map', label: 'Карта склада', icon: Map },
    { to: '/journal', label: 'Журнал операций', icon: History },
    { to: '/products', label: 'Товары', icon: Package },
  ],
  admin: [
    { to: '/admin/db', label: 'База данных', icon: Database },
    { to: '/admin/requests', label: 'Запросы пользователей', icon: MessageSquare },
    { to: '/admin/upload', label: 'Загрузка данных', icon: Upload },
  ],
  keeper: [
    { to: '/m/tasks', label: 'Задания', icon: ClipboardList },
    { to: '/m/scan', label: 'Сканирование', icon: ScanLine },
    { to: '/m/stock', label: 'Остатки', icon: Boxes },
    { to: '/m/voice', label: 'Голосовой запрос', icon: Mic },
    { to: '/m/journal', label: 'Журнал', icon: History },
    { to: '/m/settings', label: 'Настройки', icon: Settings },
  ],
}
export const HOME: Record<Role, string> = { operator: '/', admin: '/admin/db', keeper: '/m/tasks' }
export const ROLE_LABEL: Record<Role, string> = { operator: 'Оператор', admin: 'Администратор', keeper: 'Кладовщик' }
