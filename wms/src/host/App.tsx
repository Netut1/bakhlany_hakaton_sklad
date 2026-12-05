import { useMemo, useState } from 'react'
import { SmartWarehouse, createMockAdapters, type User, type WmsConfig, type WmsEvent } from '../module'
import { hostAuth } from './auth'
import Login from './Login'

// Standalone-хост: подключает к модулю mock-адаптеры. Для боевой системы здесь подставляются реальные.
const base = createMockAdapters()
const config: WmsConfig = { routing: 'hash', warehouseName: 'Основной склад', pollIntervalMs: 2000 }
const onEvent = (e: WmsEvent) => console.log('[smart-warehouse]', e)

export default function HostApp() {
  const [user, setUser] = useState<User | null>(() => hostAuth.restore())
  // порт auth привязан к текущему пользователю хоста
  const adapters = useMemo(
    () => (user ? { ...base, auth: { changePassword: async (o: string, n: string) => hostAuth.changePassword(user.login, o, n) } } : base),
    [user?.login], // eslint-disable-line react-hooks/exhaustive-deps
  )
  if (!user) return <Login onLogin={setUser} />
  return <SmartWarehouse user={user} adapters={adapters} config={config} onEvent={onEvent} onLogout={() => { hostAuth.logout(); setUser(null) }} />
}
