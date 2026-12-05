import type { Location, Product, StockRow, Task } from '../../api/types'
import type { GetState } from '../contract'
import { naturalCompare, pct } from '../format'
import type { CellStock, CellStockItem, ProductStock, ProductStockCell } from '../ports'
import type { WarehouseService } from '../warehouse/service'

/** Задание, которое ещё не выполнено и держит товар / место */
const ACTIVE: ReadonlySet<Task['status']> = new Set(['planned', 'waiting', 'in_progress'])
const sum = (xs: readonly number[]) => xs.reduce((a, n) => a + n, 0)
const key = (productId: string, locationId: string) => `${productId}|${locationId}`

export interface StockLine {
  productId: string; locationId: string; qty: number; lots: string[]
  /** сколько из qty уже закреплено за невыполненными заданиями на отбор / перемещение из этой ячейки */
  reserved: number
  /** qty − reserved, не меньше нуля */
  available: number
}
export interface ProductTotals { productId: string; total: number; reserved: number; available: number; cells: number }
export interface StockSummary { units: number; positions: number; cells: number; occupied: number; empty: number; capacity: number; fillPct: number; reservedUnits: number }

export interface CellDescription {
  /** адрес распознан и такая ячейка есть */
  found: boolean
  address: string | null
  items: { name: string; qty: number; unit: string }[]
  total: number
  /** готовая фраза: на экран и для озвучивания */
  text: string
}

/**
 * Сервис «Остатки»: текущее количество товаров по адресам.
 * Остатки он только ЧИТАЕТ — меняют их исключительно подтверждённые складские операции, это единственная
 * точка записи. Публичный API для других модулей: карта (занятость, содержимое), голос (describeCell),
 * задания (available / lines).
 */
export function createStockService(get: GetState, deps: { warehouse: WarehouseService }) {
  const { warehouse } = deps

  /** Свёртка по (товар, ячейка): партии объединяются, добавляется резерв по активным заданиям */
  const lines = (): StockLine[] => {
    const { stock, tasks } = get()
    const reserved = new Map<string, number>()
    for (const t of tasks) if (ACTIVE.has(t.status) && t.source) reserved.set(key(t.productId, t.source), (reserved.get(key(t.productId, t.source)) ?? 0) + t.qty)
    const by = new Map<string, StockLine>()
    for (const r of stock as StockRow[]) {
      if (r.qty <= 0) continue
      const k = key(r.productId, r.locationId), l = by.get(k) ?? { productId: r.productId, locationId: r.locationId, qty: 0, lots: [], reserved: 0, available: 0 }
      l.qty += r.qty
      if (r.lot && !l.lots.includes(r.lot)) l.lots.push(r.lot)
      by.set(k, l)
    }
    return [...by.values()].map((l) => { const res = Math.min(l.qty, reserved.get(key(l.productId, l.locationId)) ?? 0); return { ...l, reserved: res, available: l.qty - res } })
  }
  const prod = (id: string): Product | undefined => get().products.find((p) => p.id === id)

  return {
    /** Все ненулевые строки остатков по адресам, в порядке обхода склада */
    lines(): StockLine[] {
      const order = new Map(warehouse.cells().map((l, i) => [l.id, i]))
      return lines().sort((a, b) => (order.get(a.locationId) ?? 1e9) - (order.get(b.locationId) ?? 1e9) || naturalCompare(a.productId, b.productId))
    },

    qty(productId: string, locationId: string): number { return lines().find((l) => l.productId === productId && l.locationId === locationId)?.qty ?? 0 },
    /** Сколько можно взять в новое задание из ячейки: остаток минус уже закреплённое */
    available(productId: string, locationId: string): number { return lines().find((l) => l.productId === productId && l.locationId === locationId)?.available ?? 0 },
    cellUsed(locationId: string): number { return sum(lines().filter((l) => l.locationId === locationId).map((l) => l.qty)) },

    /** Содержимое ячейки с заполнением и ожидаемым поступлением */
    cell(locationId: string): CellStock | undefined {
      const loc: Location | undefined = get().locations.find((l) => l.id === locationId)
      if (!loc) return undefined
      const items: CellStockItem[] = lines().filter((l) => l.locationId === locationId).map((l) => {
        const p = prod(l.productId)
        return { productId: l.productId, sku: p?.sku ?? l.productId, name: p?.name ?? l.productId, unit: p?.unit ?? 'шт.', qty: l.qty, lots: l.lots, reserved: l.reserved, available: l.available }
      }).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      const used = sum(items.map((i) => i.qty))
      const incoming = sum(get().tasks.filter((t) => ACTIVE.has(t.status) && t.target === locationId).map((t) => t.qty))
      return { locationId, zone: loc.zone, capacity: loc.capacity, used, free: Math.max(0, loc.capacity - used), fillPct: pct(used, loc.capacity), incoming, items }
    },

    /** Где лежит товар и сколько */
    product(productId: string): ProductStock {
      const order = new Map(warehouse.cells().map((l, i) => [l.id, i]))
      const cells: ProductStockCell[] = lines().filter((l) => l.productId === productId)
        .sort((a, b) => (order.get(a.locationId) ?? 1e9) - (order.get(b.locationId) ?? 1e9))
        .map((l) => ({ locationId: l.locationId, qty: l.qty, reserved: l.reserved, available: l.available, lots: l.lots }))
      return { productId, total: sum(cells.map((c) => c.qty)), reserved: sum(cells.map((c) => c.reserved)), available: sum(cells.map((c) => c.available)), cells }
    },

    /** Итоги по каждому товару, у которого есть остаток */
    totalsByProduct(): ProductTotals[] {
      const by = new Map<string, ProductTotals>()
      for (const l of lines()) {
        const t = by.get(l.productId) ?? { productId: l.productId, total: 0, reserved: 0, available: 0, cells: 0 }
        t.total += l.qty; t.reserved += l.reserved; t.available += l.available; t.cells++
        by.set(l.productId, t)
      }
      return [...by.values()]
    },

    summary(): StockSummary {
      const ls = lines(), cells = get().locations
      const capacity = sum(cells.map((c) => c.capacity)), units = sum(ls.map((l) => l.qty))
      const occupied = new Set(ls.map((l) => l.locationId)).size
      return {
        units, positions: new Set(ls.map((l) => l.productId)).size, cells: cells.length, occupied, empty: cells.length - occupied,
        capacity, fillPct: pct(units, capacity), reservedUnits: sum(ls.map((l) => l.reserved)),
      }
    },

    /**
     * Ответ на «Остатки в ячейке А-1-1»: принимает адрес в любой записи (кириллица, пробелы, тире),
     * возвращает данные и готовую фразу для экрана и озвучивания.
     */
    describeCell(rawAddress: string): CellDescription {
      const loc = warehouse.resolveAddress(rawAddress)
      if (!loc) {
        const parsed = warehouse.parseAddress(rawAddress)
        return { found: false, address: parsed, items: [], total: 0, text: parsed ? `Ячейка ${parsed} не найдена` : 'Адрес не распознан' }
      }
      const c = this.cell(loc.id)!
      const items = c.items.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit }))
      const text = items.length ? `В ячейке ${loc.id}: ${items.map((i) => `${i.name} — ${i.qty} ${i.unit}`).join('; ')}` : `В ячейке ${loc.id} пусто`
      return { found: true, address: loc.id, items, total: c.used, text }
    },
  }
}
export type StockService = ReturnType<typeof createStockService>
