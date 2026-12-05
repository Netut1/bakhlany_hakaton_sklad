import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '../components/Sidebar'
import { Topbar } from '../components/Topbar'
import { useAuth } from '../module/hooks'
import { SettingsModal } from '../components/SettingsModal'
import { useNav, useSync, useWms } from '../module/hooks'

export default function DesktopLayout() {
  const user = useAuth((s) => s.user)!
  const [collapsed, setCollapsed] = useState(false)
  const [settings, setSettings] = useState(false)
  useSync()
  const ready = useWms((s) => s.ready), error = useWms((s) => s.error)
  const nav = useNav()
  return (
    <div className="flex h-full">
      <Sidebar items={nav} collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setCollapsed(!collapsed)} withSearch={user.role === 'operator'} onSettings={user.role === 'admin' ? () => setSettings(true) : undefined} />
        <main className="flex-1 overflow-y-auto p-6">{ready ? <Outlet /> : error ? <p className="text-danger">Не удалось загрузить данные: {error}</p> : <p className="text-muted">Загрузка…</p>}</main>
      </div>
      <SettingsModal open={settings} onClose={() => setSettings(false)} />
    </div>
  )
}
