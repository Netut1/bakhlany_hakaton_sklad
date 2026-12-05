export type DataType = 'products' | 'locations' | 'inventory'
export interface RowError { row: number; field: string; msg: string }

export const TYPES: Record<DataType, { label: string; cols: string[]; sample: string; bad: string }> = {
  products: {
    label: 'Товары', cols: ['product_id', 'sku', 'product_name', 'category', 'unit', 'barcode'],
    sample: 'product_id,sku,product_name,category,unit,barcode\nP0101,SKU-0101,Сок яблочный,Напитки,шт.,2000000001018\nP0102,SKU-0102,Гречка,Бакалея,упак.,2000000001025',
    bad: 'product_id,sku,product_name,category,unit,barcode\nP0101,SKU-0101,Сок яблочный,Напитки,шт.,2000000001018\nP0102,SKU-12,,Бакалея,упак.,123\nP0101,SKU-0103,Чай,Напитки,шт.,2000000001032',
  },
  locations: {
    label: 'Ячейки', cols: ['location_id', 'zone', 'aisle', 'rack', 'level', 'capacity_units', 'location_type'],
    sample: 'location_id,zone,aisle,rack,level,capacity_units,location_type\nB-1-21,B,1,21,1,100,STORAGE\nB-1-22,B,1,22,1,100,PICK_FACE',
    bad: 'location_id,zone,aisle,rack,level,capacity_units,location_type\nB-1-21,B,1,21,1,100,STORAGE\nBX,B,1,22,1,0,PICK_FACE\nB-1-23,B,1,23,1,100,SHELF',
  },
  inventory: {
    label: 'Остатки', cols: ['product_id', 'location_id', 'quantity', 'lot'],
    sample: 'product_id,location_id,quantity,lot\nP0001,A-1-1,5,LOT-0001\nP0002,A-1-2,8,LOT-0002',
    bad: 'product_id,location_id,quantity,lot\nP0001,A-1-1,5,LOT-0001\nP9999,A-1-2,8,LOT-0002\nP0002,Z-9-9,-3,LOT-0002',
  },
}

const int = (v: string) => /^\d+$/.test(v.trim())
export function validate(type: DataType, header: string[], rows: string[][], ctx: { products: Set<string>; locations: Set<string> }) {
  const fileErrors: string[] = [], errors: RowError[] = []
  if (!header.length) return { fileErrors: ['Файл пуст'], errors }
  const missing = TYPES[type].cols.filter((c) => !header.includes(c))
  if (missing.length) return { fileErrors: [`Не хватает колонок: ${missing.join(', ')}`], errors }
  if (!rows.length) return { fileErrors: ['В файле нет строк с данными'], errors }

  const idx = Object.fromEntries(header.map((h, i) => [h, i]))
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    const row = i + 2   // строка 1 — заголовок
    const g = (f: string) => (r[idx[f]] ?? '').trim()
    const err = (field: string, msg: string) => errors.push({ row, field, msg })
    const req = (f: string) => { if (!g(f)) { err(f, 'Пустое значение'); return false } return true }
    const dup = (key: string, field: string) => { const prev = seen.get(`${field}:${key}`); if (prev) err(field, `Дубликат (уже в строке ${prev})`); else seen.set(`${field}:${key}`, row) }

    if (type === 'products') {
      if (req('product_id')) { if (!/^P\d{4}$/.test(g('product_id'))) err('product_id', 'Формат P0000'); else dup(g('product_id'), 'product_id') }
      if (req('sku') && !/^SKU-\d{4}$/.test(g('sku'))) err('sku', 'Формат SKU-0000')
      req('product_name'); req('category'); req('unit')
      if (req('barcode')) { if (!/^\d{13}$/.test(g('barcode'))) err('barcode', 'Штрихкод — 13 цифр'); else dup(g('barcode'), 'barcode') }
    } else if (type === 'locations') {
      if (req('location_id')) { if (!/^[A-Z]-\d+-\d+$/.test(g('location_id'))) err('location_id', 'Формат A-1-1'); else dup(g('location_id'), 'location_id') }
      req('zone')
      for (const f of ['aisle', 'rack', 'level']) if (req(f) && (!int(g(f)) || +g(f) < 1)) err(f, 'Целое число ≥ 1')
      if (req('capacity_units') && (!int(g('capacity_units')) || +g('capacity_units') < 1)) err('capacity_units', 'Вместимость должна быть > 0')
      if (req('location_type') && !['PICK_FACE', 'STORAGE'].includes(g('location_type'))) err('location_type', 'Допустимо: PICK_FACE, STORAGE')
    } else {
      if (req('product_id') && !ctx.products.has(g('product_id'))) err('product_id', `Неизвестный товар ${g('product_id')}`)
      if (req('location_id') && !ctx.locations.has(g('location_id'))) err('location_id', `Неизвестная ячейка ${g('location_id')}`)
      if (req('quantity') && !int(g('quantity'))) err('quantity', 'Количество — целое число ≥ 0')
      req('lot')
      if (g('product_id') && g('location_id')) dup(`${g('product_id')}|${g('location_id')}`, 'pair')
    }
  })
  return { fileErrors, errors }
}
