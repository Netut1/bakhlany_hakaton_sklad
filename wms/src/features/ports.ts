import type { Location, Product, Result } from '../api/types'

/**
 * ПОРТЫ МОДУЛЕЙ «Управление складом», «Товары», «Остатки».
 * Все необязательные: нет порта — соответствующие кнопки редактирования скрыты, страницы работают
 * в режиме просмотра поверх snapshot() порта data. Бизнес-правила обязан соблюдать сам порт
 * (в mock они в src/adapters/mock/master.ts, на бэкенде — app/services/rules.py).
 */

// ---------- Управление складом ----------
export type CellType = Location['type']

/** Адрес ячейки собирается из зоны, прохода и стеллажа: «A-1-1». Адрес после создания не меняется */
export interface CellInput { zone: string; aisle: number; rack: number; level?: number; capacity: number; type: CellType }
/** Менять можно только параметры, не адрес: на адрес ссылаются остатки, задания и журнал */
export interface CellPatch { capacity?: number; type?: CellType; level?: number }
/** Пакетное создание ряда: стеллажи rackFrom…rackTo в одном проходе */
export interface CellBatchInput { zone: string; aisle: number; rackFrom: number; rackTo: number; level?: number; capacity: number; type: CellType }
export interface BatchResult { created: string[]; skipped: string[] }

export interface WarehousePort {
  createCell(input: CellInput): Promise<Result<Location>>
  createCells(input: CellBatchInput): Promise<Result<BatchResult>>
  updateCell(id: string, patch: CellPatch): Promise<Result<Location>>
  deleteCell(id: string): Promise<Result<undefined>>
}

// ---------- Товары ----------
export interface ProductInput { sku: string; name: string; category: string; unit: string; /** пусто — присваивается автоматически */ barcode?: string }
export type ProductPatch = Partial<ProductInput>

export interface CatalogPort {
  createProduct(input: ProductInput): Promise<Result<Product>>
  updateProduct(id: string, patch: ProductPatch): Promise<Result<Product>>
  deleteProduct(id: string): Promise<Result<undefined>>
}

// ---------- Остатки (только чтение: остатки меняют ТОЛЬКО подтверждённые операции) ----------
export interface CellStockItem { productId: string; sku: string; name: string; unit: string; qty: number; lots: string[]; reserved: number; available: number }
export interface CellStock {
  locationId: string; zone: string; capacity: number; used: number; free: number; fillPct: number
  /** сколько единиц ожидает размещения в этой ячейке по активным заданиям */
  incoming: number
  items: CellStockItem[]
}
export interface ProductStockCell { locationId: string; qty: number; reserved: number; available: number; lots: string[] }
export interface ProductStock { productId: string; total: number; reserved: number; available: number; cells: ProductStockCell[] }

/** Серверное чтение остатков для потребителей без полного snapshot (голосовой модуль, ТСД) */
export interface StockPort {
  cell(locationId: string): Promise<Result<CellStock>>
  product(productId: string): Promise<Result<ProductStock>>
}
