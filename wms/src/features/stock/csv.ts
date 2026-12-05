import type { Product } from '../../api/types'
import type { StockLine } from './service'

const esc = (v: string | number) => { const s = String(v); return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }

/** Выгрузка остатков по адресам. Колонки совпадают с inventory_initial.csv датасета (+ резерв и доступно), поэтому файл можно загрузить обратно */
export function stockToCsv(lines: readonly StockLine[], products: readonly Product[]): string {
  const pm = new Map(products.map((p) => [p.id, p]))
  const head = ['product_id', 'sku', 'location_id', 'quantity', 'lot', 'reserved', 'available', 'product_name']
  const rows = lines.map((l) => [l.productId, pm.get(l.productId)?.sku ?? '', l.locationId, l.qty, l.lots.join('|'), l.reserved, l.available, pm.get(l.productId)?.name ?? ''].map(esc).join(','))
  return '\uFEFF' + [head.join(','), ...rows].join('\r\n') + '\r\n'
}
