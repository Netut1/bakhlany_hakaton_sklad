export interface Product { id: string; sku: string; name: string; category: string; unit: string; barcode: string }
export interface Location { id: string; zone: string; aisle: number; rack: number; level: number; capacity: number; type: 'PICK_FACE' | 'STORAGE' }
export interface StockRow { productId: string; locationId: string; qty: number; lot: string }

export type TaskType = 'placement' | 'move' | 'pick'
export type TaskStatus = 'planned' | 'waiting' | 'in_progress' | 'done' | 'error'
export const TASK_LABEL: Record<TaskType, string> = { placement: 'Размещение', move: 'Перемещение', pick: 'Отбор' }

export interface Task {
  id: number; type: TaskType; productId: string
  source: string | null; target: string | null   // null: «Приёмка» для размещения, «Выдача» для отбора
  qty: number; actualQty?: number; status: TaskStatus
  createdAt: string; doneAt?: string; assignedTo: string; title?: string
}
export interface Operation {
  id: number; time: string; taskId: number | null; type: TaskType; productId: string
  source: string | null; target: string | null; qty: number
  status: 'done' | 'error'; message?: string; operator: string; idempotencyKey: string
}
export interface Snapshot { version: number; products: Product[]; locations: Location[]; stock: StockRow[]; tasks: Task[]; operations: Operation[] }

export type Result<T = undefined> = { ok: true; data: T; duplicate?: boolean } | { ok: false; error: string }
export type ScanResult =
  | { ok: true; product: Product }
  | { ok: false; kind: 'unknown' | 'mismatch'; error: string; product?: Product }

export type ReqStatus = 'new' | 'approved' | 'rejected'
export interface Msg { from: 'user' | 'admin'; text: string; time: string }
export interface Req { id: number; user: string; role: 'admin' | 'operator' | 'keeper'; subject: string; status: ReqStatus; messages: Msg[] }

export interface NewTask { type: TaskType; productId: string; source?: string | null; target?: string | null; qty: number }

/** Порт данных склада. Реальный бэкенд (FastAPI и т.д.) реализует этот интерфейс */
export interface WmsApi {
  snapshot(): Promise<Snapshot>
  createTask(input: NewTask, operator: string): Promise<Result<Task>>
  startTask(id: number): Promise<Result<Task>>
  scan(code: string, expectedProductId?: string): Promise<ScanResult>
  confirmTask(id: number, p: { qty: number; code: string; operator: string }): Promise<Result<Task>>
  /** необязательно: сброс демо-данных (есть только у mock) */
  resetDemo?(): Promise<void>
  /** необязательно: push-уведомления об изменениях (WebSocket/SSE). Возвращает функцию отписки */
  subscribe?(onChange: () => void): () => void
}

export const endpoints = (t: Pick<Task, 'type' | 'source' | 'target'>) => ({
  from: t.source ?? 'Приёмка',
  to: t.target ?? 'Выдача',
})
