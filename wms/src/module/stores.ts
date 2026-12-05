import { createStore } from 'zustand/vanilla'
import type { Location, NewTask, Operation, Product, Req, Result, StockRow, Task } from '../api/types'
import type { StoragePort, WmsAdapters, WmsConfig, WmsEvent } from './ports'

/** Сторы создаются на КАЖДЫЙ экземпляр модуля (никаких глобальных синглтонов) */
export interface WmsState {
  ready: boolean; error: string | null; version: number
  products: Product[]; locations: Location[]; stock: StockRow[]; tasks: Task[]; operations: Operation[]
  refresh: () => Promise<void>
  createTask: (i: NewTask, operator: string) => Promise<Result<Task>>
  startTask: (id: number) => Promise<Result<Task>>
  confirmTask: (id: number, p: { qty: number; code: string; operator: string }) => Promise<Result<Task>>
  resetDemo: () => Promise<void>
}
export interface UiState { query: string; cell: string; setQuery: (q: string) => void; setCell: (c: string) => void }
export type ScanStatus = 'idle' | 'ok' | 'mismatch' | 'unknown'
export interface ScanState { taskId: number | null; code: string; status: ScanStatus; message: string; patch: (p: Partial<ScanState>) => void; reset: () => void }
export interface ToastMsg { id: number; text: string; kind: 'ok' | 'err' | 'info' }
export interface ToastState { items: ToastMsg[]; push: (text: string, kind?: ToastMsg['kind']) => void }
export type Theme = 'light' | 'dark'
export interface ThemeState { theme: Theme; toggle: () => void }
export interface RequestsState {
  items: Req[]; loaded: boolean
  load: () => Promise<void>
  send: (id: number, text: string) => Promise<void>
  decide: (id: number, status: 'approved' | 'rejected', text: string) => Promise<void>
}

export function createStores(adapters: WmsAdapters, config: WmsConfig, emit: (e: WmsEvent) => void, storage: StoragePort) {
  const data = adapters.data

  const wms = createStore<WmsState>((set, get) => ({
    ready: false, error: null, version: 0, products: [], locations: [], stock: [], tasks: [], operations: [],
    refresh: async () => {
      try {
        const s = await data.snapshot()
        if (s.version !== get().version || !get().ready) set({ ...s, ready: true, error: null })
      } catch (e) { set({ error: e instanceof Error ? e.message : 'Ошибка загрузки данных' }) }
    },
    createTask: async (i, op) => {
      const r = await data.createTask(i, op)
      if (r.ok) emit({ type: 'task.created', task: r.data })
      await get().refresh(); return r
    },
    startTask: async (id) => { const r = await data.startTask(id); await get().refresh(); return r },
    confirmTask: async (id, p) => {
      const r = await data.confirmTask(id, p)
      if (!r.ok) emit({ type: 'task.rejected', taskId: id, error: r.error })
      else if (!r.duplicate) emit({ type: 'task.confirmed', task: r.data, qty: p.qty })
      await get().refresh(); return r
    },
    resetDemo: async () => { await data.resetDemo?.(); await get().refresh() },
  }))

  const ui = createStore<UiState>((set) => ({ query: '', cell: 'A-1-1', setQuery: (query) => set({ query }), setCell: (cell) => set({ cell }) }))

  const scan = createStore<ScanState>((set) => ({
    taskId: null, code: '', status: 'idle', message: '',
    patch: (p) => set(p), reset: () => set({ taskId: null, code: '', status: 'idle', message: '' }),
  }))

  let tid = 0
  const toast = createStore<ToastState>((set) => ({
    items: [],
    push: (text, kind = 'info') => {
      const id = ++tid
      set((s) => ({ items: [...s.items, { id, text, kind }] }))
      setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 3500)
    },
  }))

  const initial = (storage.get('theme') as Theme | null) ?? config.theme ?? 'light'
  const theme = createStore<ThemeState>((set, get) => ({
    theme: initial,
    toggle: () => { const t: Theme = get().theme === 'light' ? 'dark' : 'light'; storage.set('theme', t); set({ theme: t }) },
  }))

  const requests = createStore<RequestsState>((set, get) => ({
    items: [], loaded: false,
    load: async () => { if (adapters.requests) set({ items: await adapters.requests.list(), loaded: true }) },
    send: async (id, text) => { await adapters.requests?.send(id, text); await get().load() },
    decide: async (id, status, text) => { await adapters.requests?.decide(id, status, text); emit({ type: 'request.decided', id, status }); await get().load() },
  }))

  return { wms, ui, scan, toast, theme, requests }
}
export type Stores = ReturnType<typeof createStores>
