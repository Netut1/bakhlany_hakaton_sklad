import { useEffect } from 'react'
import { create } from 'zustand'
import { api, STORAGE_KEY } from '../api/mockApi'
import type { NewTask, Operation, Product, Location, StockRow, Task, Result } from '../api/types'

interface WmsState {
  ready: boolean; version: number
  products: Product[]; locations: Location[]; stock: StockRow[]; tasks: Task[]; operations: Operation[]
  refresh: () => Promise<void>
  createTask: (i: NewTask, operator: string) => Promise<Result<Task>>
  startTask: (id: number) => Promise<Result<Task>>
  confirmTask: (id: number, p: { qty: number; code: string; operator: string }) => Promise<Result<Task>>
  resetDemo: () => Promise<void>
}

export const useWms = create<WmsState>((set, get) => {
  // после любой мутации сразу подтягиваем общее состояние
  const sync = async <T,>(p: Promise<T>) => { const r = await p; await get().refresh(); return r }
  return {
    ready: false, version: 0, products: [], locations: [], stock: [], tasks: [], operations: [],
    refresh: async () => {
      const s = await api.snapshot()
      if (s.version !== get().version) set({ ...s, ready: true })
      else if (!get().ready) set({ ready: true })
    },
    createTask: (i, op) => sync(api.createTask(i, op)),
    startTask: (id) => sync(api.startTask(id)),
    confirmTask: (id, p) => sync(api.confirmTask(id, p)),
    resetDemo: () => sync(api.resetDemo()),
  }
})

/** Имитация синхронизации: опрос раз в 2 с + мгновенный отклик на изменения из другой вкладки/окна */
export function useSync() {
  useEffect(() => {
    const { refresh } = useWms.getState()
    refresh()
    const timer = setInterval(refresh, 2000)
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && refresh()
    window.addEventListener('storage', onStorage)
    return () => { clearInterval(timer); window.removeEventListener('storage', onStorage) }
  }, [])
}
