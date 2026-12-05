import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '../components/Sidebar'
import { Topbar } from '../components/Topbar'
import { useAuth } from '../store/app'
import { NAV } from '../config/nav'
import { SettingsModal } from '../components/SettingsModal'
import { useSync, useWms } from '../store/wms'

export default function DesktopLayout() {
  const user = useAuth((s) => s.user)!
  const [collapsed, setCollapsed] = useState(false)
  const [settings, setSettings] = useState(false)
  useSync()
  const ready = useWms((s) => s.ready)
  return (
    <div className="flex h-full">
      <Sidebar items={NAV[user.role]} collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setCollapsed(!collapsed)} withSearch={user.role === 'operator'} onSettings={user.role === 'admin' ? () => setSettings(true) : undefined} />
        <main className="flex-1 overflow-y-auto p-6">{ready ? <Outlet /> : <p className="text-muted">Загрузка…</p>}</main>
      </div>
      <SettingsModal open={settings} onClose={() => setSettings(false)} />
    </div>
  )
}
