import type { Product } from '../../api/types'
import { canonicalProductCode, classifyCode, cleanCode, scanHint } from '../../lib/scanCodes'
import type { GetState } from '../contract'
import { autoBarcode, autoSku, nextProductId, productDeleteBlockers } from './rules'

export type ResolvedCode =
  | { kind: 'product'; code: string; product: Product }
  | { kind: 'cell'; code: string; locationId?: string }
  | { kind: 'unknown'; code: string; hint: string }

/**
 * Сервис «Товары»: каталог, SKU, штрихкоды.
 * Публичный API для других модулей: сканер вызывает resolveCode, задания и поиск — search/byId.
 */
export function createCatalogService(get: GetState) {
  const hay = (p: Product) => [p.name, p.sku, p.barcode, p.category, p.id].map((x) => x.toLowerCase())

  return {
    all(): Product[] { return get().products },
    byId(id: string): Product | undefined { return get().products.find((p) => p.id === id) },
    bySku(sku: string): Product | undefined { const s = sku.trim().toUpperCase(); return get().products.find((p) => p.sku.toUpperCase() === s) },
    byBarcode(code: string): Product | undefined { return get().products.find((p) => p.barcode === cleanCode(code)) },
    categories(): string[] { return [...new Set(get().products.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru')) },

    /** Поиск по названию, SKU, штрихкоду, категории. Точное совпадение SKU/штрихкода — первым */
    search(q: string, opts: { category?: string; limit?: number } = {}): Product[] {
      const s = q.trim().toLowerCase()
      let rows = get().products.filter((p) => !opts.category || p.category === opts.category)
      if (s) {
        const exact = (p: Product) => (p.sku.toLowerCase() === s || p.barcode === s || p.id.toLowerCase() === s ? 0 : p.name.toLowerCase().startsWith(s) ? 1 : 2)
        rows = rows.filter((p) => hay(p).some((h) => h.includes(s))).sort((a, b) => exact(a) - exact(b))
      }
      return opts.limit ? rows.slice(0, opts.limit) : rows
    },

    /**
     * Что за код считан сканером: товар (EAN-13 / SKU), ячейка (QR «A-1-1») или неизвестное.
     * Учитывает особенность датасета: контрольная цифра штрихкода в справочнике может не сходиться с этикеткой.
     */
    resolveCode(raw: string): ResolvedCode {
      const products = get().products
      const c = classifyCode(raw, get().locations)
      if (c.kind === 'cell') return { kind: 'cell', code: c.code, locationId: c.locationId }
      const code = canonicalProductCode(raw, products)
      const p = products.find((x) => x.barcode === code || x.sku.toUpperCase() === code.toUpperCase() || x.id === code)
      return p ? { kind: 'product', code, product: p } : { kind: 'unknown', code, hint: scanHint(raw) }
    },

    /** Предзаполнение формы «Новый товар»: свободные id, SKU и внутренний штрихкод */
    nextIds(): { id: string; sku: string; barcode: string } {
      const id = nextProductId(get().products)
      return { id, sku: autoSku(id), barcode: autoBarcode(id) }
    },
    deleteBlockers(id: string): string[] { return productDeleteBlockers(id, get()) },
  }
}
export type CatalogService = ReturnType<typeof createCatalogService>
