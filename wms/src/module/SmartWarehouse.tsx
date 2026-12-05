import { useCallback, useMemo, useRef } from 'react'
import { HashRouter, MemoryRouter } from 'react-router-dom'
import { useStore } from 'zustand'
import { HOME } from '../config/nav'
import { ToastHost } from '../components/ui'
import { FEATURES } from '../features'
import { buildServices } from '../features/registry'
import { ModuleContext, type Ctx } from './hooks'
import { ModuleRoutes } from './ModuleRoutes'
import { createStores } from './stores'
import { browserStorage } from './storage'
import type { SmartWarehouseProps, WmsEvent } from './ports'

const NOOP = () => {}

/**
 * Корневой компонент модуля. Самодостаточен: свои сторы, роутер, стили (всё под .wms-root).
 * Размер задаёт контейнер хоста: у родителя должна быть высота (модуль занимает 100%).
 */
export function SmartWarehouse({ user, adapters, config, onEvent, onLogout, className, style }: SmartWarehouseProps) {
  const cfg = useMemo(() => config ?? {}, [config])
  const onEventRef = useRef(onEvent); onEventRef.current = onEvent
  const emit = useCallback((e: WmsEvent) => onEventRef.current?.(e), [])
  const fallback = useMemo(() => browserStorage(), [])
  const storage = adapters.storage ?? fallback

  // сторы живут, пока не сменились адаптеры
  const stores = useMemo(() => createStores(adapters, cfg, emit, storage), [adapters, emit, storage]) // eslint-disable-line react-hooks/exhaustive-deps
  // сервисы модулей читают состояние из стора лениво, поэтому создаются один раз на экземпляр
  const services = useMemo(() => buildServices(FEATURES, () => stores.wms.getState()), [stores])
  const value = useMemo<Ctx>(() => ({ ...stores, services, adapters, config: cfg, user, onLogout: onLogout ?? NOOP, emit }), [stores, services, adapters, cfg, user, onLogout, emit])
  const theme = useStore(stores.theme, (s) => s.theme)

  const Router = cfg.routing === 'hash' ? HashRouter : MemoryRouter
  const routerProps = cfg.routing === 'hash' ? {} : { initialEntries: [HOME[user.role]] }

  return (
    <ModuleContext.Provider value={value}>
      <div className={['wms-root', className].filter(Boolean).join(' ')} data-theme={theme} style={{ height: '100%', ...style }}>
        <Router key={`${user.login}:${user.role}`} {...routerProps}><ModuleRoutes /></Router>
        <ToastHost />
      </div>
    </ModuleContext.Provider>
  )
}
