import type { Location, Product, StockRow, Task } from './types'

export const cellItems = (stock: StockRow[], loc: string) => stock.filter((r) => r.locationId === loc && r.qty > 0)
export const cellQty = (stock: StockRow[], loc: string) => cellItems(stock, loc).reduce((a, r) => a + r.qty, 0)
export const productQty = (stock: StockRow[], pid: string) => stock.filter((r) => r.productId === pid).reduce((a, r) => a + r.qty, 0)
export const productCells = (stock: StockRow[], pid: string) => stock.filter((r) => r.productId === pid && r.qty > 0).map((r) => r.locationId)
export const occupiedCells = (stock: StockRow[], locs: Location[]) => locs.filter((l) => cellQty(stock, l.id) > 0).length
export const positions = (stock: StockRow[]) => new Set(stock.filter((r) => r.qty > 0).map((r) => r.productId)).size
export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
export const byId = (products: Product[]) => new Map(products.map((p) => [p.id, p]))

/** Ячейки для подсветки по поиску: адрес ячейки или товар (название / SKU / штрихкод) */
export function searchCells(q: string, products: Product[], stock: StockRow[], locs: Location[]): Set<string> {
  const s = q.trim().toLowerCase(), out = new Set<string>()
  if (!s) return out
  const exact = locs.find((l) => l.id.toLowerCase() === s)
  if (exact) return out.add(exact.id)
  const ids = new Set(products.filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode.includes(s)).map((p) => p.id))
  stock.forEach((r) => { if (r.qty > 0 && ids.has(r.productId)) out.add(r.locationId) })
  locs.forEach((l) => { if (l.id.toLowerCase().includes(s)) out.add(l.id) })
  return out
}
export const taskAddr = (t: Task) => (t.type === 'move' ? `${t.source} → ${t.target}` : t.type === 'pick' ? t.source : t.target)
