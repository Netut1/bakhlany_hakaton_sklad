import { createContext, useContext, useEffect } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import { NAV, type NavItem } from '../config/nav'
import type { Stores, WmsState, UiState, ScanState, ToastState, ThemeState, RequestsState } from './stores'
import type { User, WmsAdapters, WmsConfig, WmsEvent } from './ports'
import type { WmsServices } from '../features/contract'

export type { ScanStatus } from './stores'
export type { ReqStatus } from '../api/types'

export interface Ctx extends Stores {
  adapters: WmsAdapters; config: WmsConfig; user: User; onLogout: () => void; emit: (e: WmsEvent) => void
  /** Сервисы функциональных модулей (склад, товары, остатки, …) — см. src/features */
  services: WmsServices
}
export const ModuleContext = createContext<Ctx | null>(null)
export function useCtx(): Ctx {
  const c = useContext(ModuleContext)
  if (!c) throw new Error('Компонент модуля используется вне <SmartWarehouse>')
  return c
}

/** Хуки с тем же API, что раньше у глобальных сторов, но привязанные к экземпляру модуля */
function hook<S>(pick: (c: Ctx) => StoreApi<S>) {
  function use(): S
  function use<T>(sel: (s: S) => T): T
  function use<T>(sel?: (s: S) => T) {
    return useStore(pick(useCtx()), (sel ?? ((s: S) => s)) as (s: S) => T)
  }
  return use
}
export const useWms = hook<WmsState>((c) => c.wms)
export const useUi = hook<UiState>((c) => c.ui)
export const useScan = hook<ScanState>((c) => c.scan)
export const useToast = hook<ToastState>((c) => c.toast)
export const useTheme = hook<ThemeState>((c) => c.theme)
export const useRequests = hook<RequestsState>((c) => c.requests)

export interface AuthView { user: User; logout: () => void; changePassword?: (oldP: string, newP: string) => Promise<string | null> }
export function useAuth(): AuthView
export function useAuth<T>(sel: (a: AuthView) => T): T
export function useAuth<T>(sel?: (a: AuthView) => T) {
  const c = useCtx()
  const v: AuthView = { user: c.user, logout: c.onLogout, changePassword: c.adapters.auth?.changePassword?.bind(c.adapters.auth) }
  return sel ? sel(v) : v
}

export const useAdapters = () => useCtx().adapters
/** Сервисы модулей: чистые функции над текущим состоянием склада. Для перерисовки при изменениях подписывайтесь через useWms */
export const useServices = () => useCtx().services
export const useConfig = () => useCtx().config
export const useEmit = () => useCtx().emit

/** Пункты меню роли; разделы без нужного порта скрываются */
export function useNav(): NavItem[] {
  const { user, adapters } = useCtx()
  return NAV[user.role].filter((i) => !(i.to === '/admin/requests' && !adapters.requests) && !(i.to === '/admin/upload' && !adapters.importer))
}

/** Синхронизация: опрос + push из порта данных (если он умеет subscribe) */
export function useSync() {
  const { wms, adapters, config } = useCtx()
  useEffect(() => {
    const refresh = wms.getState().refresh
    refresh()
    const ms = config.pollIntervalMs ?? 2000
    const timer = ms > 0 ? setInterval(refresh, ms) : undefined
    const unsub = adapters.data.subscribe?.(refresh)
    return () => { if (timer) clearInterval(timer); unsub?.() }
  }, [wms, adapters, config.pollIntervalMs])
}
