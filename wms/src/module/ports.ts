import type { CSSProperties } from 'react'
import type { Role } from '../config/nav'
import type { Req, ReqStatus, Task, WmsApi } from '../api/types'
import type { DataType } from '../lib/validate'
import type { CatalogPort, StockPort, WarehousePort } from '../features/ports'

/**
 * ПУБЛИЧНЫЕ КОНТРАКТЫ МОДУЛЯ.
 * Всё, что модуль берёт «снаружи», описано здесь. Хост реализует нужные порты и передаёт их в <SmartWarehouse adapters={…} />.
 */
export type { Role }
export type { CatalogPort, StockPort, WarehousePort } from '../features/ports'

/** Текущий пользователь. Сессией владеет хост, модуль только получает пользователя */
export interface User { login: string; name: string; role: Role }

/** Порт данных склада (обязательный): остатки, задания, журнал, скан, подтверждение */
export type DataPort = WmsApi

/** Порт «Запросы пользователей» (админ). Нет порта — раздел скрыт */
export interface RequestsPort {
  list(): Promise<Req[]>
  send(id: number, text: string): Promise<void>
  decide(id: number, status: Exclude<ReqStatus, 'new'>, text: string): Promise<void>
}

/** Порт импорта (админ). Файл проверяется в модуле, на порт приходят уже валидные строки. Нет порта — раздел скрыт */
export interface ImportPort {
  importData(p: { type: DataType; fileName: string; rows: Record<string, string>[] }): Promise<{ imported: number; skipped: number }>
}

/** Порт сканера (ТСД / камера). Нет порта — на экране сканирования остаётся эмуляция */
export interface ScannerPort { scan(): Promise<string> }

/** Порт авторизации. Модуль не рисует вход; здесь только операции над учётной записью. Нет метода — блок смены пароля скрыт */
export interface AuthPort { changePassword?(oldPassword: string, newPassword: string): Promise<string | null> }

/** Порт хранилища настроек (тема и т.п.). По умолчанию localStorage с префиксом «wms:» */
export interface StoragePort {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  subscribe?(key: string, cb: () => void): () => void
}

export interface WmsAdapters {
  data: DataPort
  requests?: RequestsPort
  importer?: ImportPort
  scanner?: ScannerPort
  auth?: AuthPort
  storage?: StoragePort
  /** Управление складом: создание / изменение / удаление ячеек. Нет порта — структура склада только для просмотра */
  warehouse?: WarehousePort
  /** Товары: создание / изменение / удаление карточек. Нет порта — каталог только для просмотра */
  catalog?: CatalogPort
  /** Серверное чтение остатков по ячейке и товару (для голоса и ТСД). Страницы остатков работают и без него — по snapshot */
  stock?: StockPort
}

/** События модуля наружу: хост подписывается через onEvent (аналитика, журнал, интеграции) */
export type WmsEvent =
  | { type: 'task.created'; task: Task }
  | { type: 'task.confirmed'; task: Task; qty: number }
  | { type: 'task.rejected'; taskId: number; error: string }
  | { type: 'scan'; code: string; ok: boolean; taskId?: number; error?: string }
  | { type: 'import.completed'; dataType: DataType; fileName: string; rows: number }
  | { type: 'request.decided'; id: number; status: Exclude<ReqStatus, 'new'> }
  | { type: 'cell.created'; ids: string[] }
  | { type: 'cell.updated'; id: string }
  | { type: 'cell.deleted'; id: string }
  | { type: 'product.created'; productId: string }
  | { type: 'product.updated'; productId: string }
  | { type: 'product.deleted'; productId: string }

export interface WmsConfig {
  /** название склада в шапке оператора */
  warehouseName?: string
  /** тема по умолчанию (если пользователь ещё не выбирал) */
  theme?: 'light' | 'dark'
  /** memory — модуль не трогает URL хоста (по умолчанию); hash — маршруты в #hash (для standalone/Electron) */
  routing?: 'memory' | 'hash'
  /** период опроса данных, мс (0 — отключить; по умолчанию 2000) */
  pollIntervalMs?: number
  features?: { map3d?: boolean }
}

export interface SmartWarehouseProps {
  user: User
  adapters: WmsAdapters
  config?: WmsConfig
  onEvent?: (e: WmsEvent) => void
  onLogout?: () => void
  className?: string
  style?: CSSProperties
}
