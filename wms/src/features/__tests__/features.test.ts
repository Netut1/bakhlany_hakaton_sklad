import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Location, Operation, Product, StockRow, Task } from '../../api/types'
import type { DataState, FeatureModule } from '../contract'
import { buildServices, featurePages, orderModules } from '../registry'
import { checkCell, checkCellPatch, planBatch, cellDeleteBlockers } from '../warehouse/rules'
import { checkProduct, autoBarcode, nextProductId, productDeleteBlockers } from '../catalog/rules'
import { createWarehouseService } from '../warehouse/service'
import { createCatalogService } from '../catalog/service'
import { createStockService } from '../stock/service'
import { stockToCsv } from '../stock/csv'
import { ean13Modules, ean13Svg } from '../catalog/ean13'
import { qrMatrix, qrSvg } from '../catalog/qr'
import { createMockCatalog, createMockStock, createMockWarehouse } from '../../adapters/mock/master'
import { createMockData } from '../../adapters/mock/data'

const loc = (id: string, capacity = 100, type: Location['type'] = 'STORAGE'): Location => {
  const [zone, aisle, rack] = id.split('-'); return { id, zone, aisle: +aisle, rack: +rack, level: 1, capacity, type }
}
const prod = (n: number, barcode?: string): Product => ({ id: `P000${n}`, sku: `SKU-000${n}`, name: `Товар ${n}`, category: 'Бакалея', unit: 'шт.', barcode: barcode ?? autoBarcode(`P000${n}`) })
const task = (o: Partial<Task>): Task => ({ id: 1, type: 'pick', productId: 'P0001', source: 'A-1-1', target: null, qty: 2, status: 'waiting', createdAt: '', assignedTo: '', ...o })
const fixture = (o: Partial<DataState> = {}): DataState => ({
  products: [prod(1), prod(2)], locations: [loc('A-1-2'), loc('A-1-1'), loc('A-1-10'), loc('B-1-1', 10)],
  stock: [{ productId: 'P0001', locationId: 'A-1-1', qty: 6, lot: 'L1' }, { productId: 'P0001', locationId: 'A-1-1', qty: 2, lot: 'L2' }, { productId: 'P0002', locationId: 'A-1-2', qty: 1, lot: '' }] as StockRow[],
  tasks: [], operations: [], ...o,
})
const services = (s: DataState) => { const get = () => s, warehouse = createWarehouseService(get); return { warehouse, catalog: createCatalogService(get), stock: createStockService(get, { warehouse }) } }

// ---------- правила ячеек ----------
test('ячейка: адрес собирается из зоны, прохода, стеллажа; кириллица приводится к латинице', () => {
  const r = checkCell({ zone: ' а ', aisle: 1, rack: 21, capacity: 50, type: 'PICK_FACE' }, [])
  assert.equal(r.value?.id, 'A-1-21'); assert.equal(r.value?.level, 1)
})
test('ячейка: дубль, плохая зона, вместимость ≤ 0, дробные числа отклоняются', () => {
  assert.match(checkCell({ zone: 'A', aisle: 1, rack: 1, capacity: 5, type: 'STORAGE' }, [loc('A-1-1')]).errors.rack, /уже существует/)
  assert.ok(checkCell({ zone: 'AB', aisle: 1, rack: 1, capacity: 5, type: 'STORAGE' }, []).errors.zone)
  assert.ok(checkCell({ zone: 'A', aisle: 1, rack: 1, capacity: 0, type: 'STORAGE' }, []).errors.capacity)
  assert.ok(checkCell({ zone: 'A', aisle: 1.5, rack: 1, capacity: 5, type: 'STORAGE' }, []).errors.aisle)
  assert.ok(checkCell({ zone: 'A', aisle: 1, rack: NaN, capacity: 5, type: 'STORAGE' }, []).errors.rack)
})
test('ячейка: вместимость нельзя сделать меньше текущего остатка', () => {
  assert.ok(checkCellPatch({ capacity: 5 }, 8).capacity)
  assert.deepEqual(checkCellPatch({ capacity: 8 }, 8), {})
})
test('пакет: существующие пропускаются, диапазон и лимит проверяются', () => {
  const p = planBatch({ zone: 'A', aisle: 1, rackFrom: 1, rackTo: 3, capacity: 10, type: 'STORAGE' }, [loc('A-1-2')])
  assert.deepEqual(p.create, ['A-1-1', 'A-1-3']); assert.deepEqual(p.skipped, ['A-1-2'])
  assert.ok(planBatch({ zone: 'A', aisle: 1, rackFrom: 5, rackTo: 1, capacity: 10, type: 'STORAGE' }, []).errors.rackTo)
  assert.ok(planBatch({ zone: 'A', aisle: 1, rackFrom: 1, rackTo: 200, capacity: 10, type: 'STORAGE' }, []).errors.rackTo)
})
test('ячейку нельзя удалить, если в ней товар, она в заданиях или в журнале', () => {
  const s = fixture({ tasks: [task({})], operations: [{ source: 'A-1-2', target: null } as Operation] })
  assert.equal(cellDeleteBlockers('A-1-1', s).length, 2)   // товар + задание
  assert.equal(cellDeleteBlockers('A-1-2', s).length, 2)   // товар + журнал
  assert.deepEqual(cellDeleteBlockers('A-1-10', s), [])
})

// ---------- правила товаров ----------
test('товар: автоштрихкод в формате датасета, следующий id', () => {
  assert.equal(autoBarcode('P0001'), '2000000000015')
  assert.equal(nextProductId([prod(1), prod(2)]), 'P0003')
})
test('товар: создание без штрихкода получает автоматический; 12 цифр дополняются; неверная контрольная — ошибка', () => {
  const ex = [prod(1)]
  assert.equal(checkProduct({ sku: 'sku-0002', name: ' Чай  чёрный ', category: 'Напитки', unit: 'шт.' }, ex, undefined, 'P0002').value?.barcode, autoBarcode('P0002'))
  assert.equal(checkProduct({ sku: 'SKU-0002', name: 'x', category: 'c', unit: 'шт.', barcode: '400638133393' }, ex, undefined, 'P0002').value?.barcode, '4006381333931')
  assert.match(checkProduct({ sku: 'SKU-0002', name: 'x', category: 'c', unit: 'шт.', barcode: '4006381333930' }, ex, undefined, 'P0002').errors.barcode, /должна быть 1/)
})
test('товар: дубли SKU и штрихкода, формат SKU, пустые поля', () => {
  const ex = [prod(1)]
  const base = { sku: 'SKU-0002', name: 'x', category: 'c', unit: 'шт.' }
  assert.ok(checkProduct({ ...base, sku: 'SKU-0001' }, ex, undefined, 'P0002').errors.sku)
  assert.ok(checkProduct({ ...base, sku: 'ABC' }, ex, undefined, 'P0002').errors.sku)
  assert.ok(checkProduct({ ...base, barcode: ex[0].barcode }, ex, undefined, 'P0002').errors.barcode)
  assert.ok(checkProduct({ ...base, name: '  ' }, ex, undefined, 'P0002').errors.name)
})
test('товар: у существующего с «битой» контрольной цифрой неизменённый штрихкод не перепроверяется', () => {
  const bad = prod(1, '2000000000013')   // как в CSV датасета
  const r = checkProduct({ sku: bad.sku, name: 'Новое имя', category: 'c', unit: 'шт.', barcode: bad.barcode }, [bad], bad)
  assert.equal(r.value?.barcode, '2000000000013')
})
test('товар нельзя удалить при остатке/заданиях/журнале', () => {
  const s = fixture({ tasks: [task({ productId: 'P0002' })] })
  assert.equal(productDeleteBlockers('P0001', s).length, 1)
  assert.equal(productDeleteBlockers('P0002', s).length, 2)
})

// ---------- сервисы ----------
test('склад: естественный порядок A-1-2 < A-1-10, зоны и итоги', () => {
  const { warehouse } = services(fixture())
  assert.deepEqual(warehouse.cells().map((l) => l.id), ['A-1-1', 'A-1-2', 'A-1-10', 'B-1-1'])
  const z = warehouse.zones(); assert.equal(z[0].zone, 'A'); assert.equal(z[0].used, 9); assert.equal(z[0].occupied, 2); assert.equal(z[0].capacity, 300)
  assert.equal(warehouse.totals().cells, 4); assert.equal(warehouse.nextRack('A', 1), 11)
})
test('склад: адрес в любой записи («а 1 1», кириллица, тире)', () => {
  const { warehouse } = services(fixture())
  for (const raw of ['А-1-1', 'а 1 1', 'A–1–1', ' a-1-1 ', 'А.1.1']) assert.equal(warehouse.resolveAddress(raw)?.id, 'A-1-1', raw)
  assert.equal(warehouse.resolveAddress('A-9-9'), undefined); assert.equal(warehouse.parseAddress('привет'), null)
})
test('остатки: партии свёрнуты, резерв считается только по активным заданиям', () => {
  const s = fixture({ tasks: [task({ qty: 3 }), task({ id: 2, qty: 5, status: 'done' }), task({ id: 3, type: 'placement', source: null, target: 'A-1-2', qty: 4, productId: 'P0002' })] })
  const { stock } = services(s)
  const l = stock.lines().find((x) => x.locationId === 'A-1-1')!
  assert.equal(l.qty, 8); assert.deepEqual(l.lots, ['L1', 'L2']); assert.equal(l.reserved, 3); assert.equal(l.available, 5)
  assert.equal(stock.available('P0001', 'A-1-1'), 5)
  assert.equal(stock.cell('A-1-2')!.incoming, 4)
  assert.equal(stock.product('P0001').total, 8)
  assert.equal(stock.summary().units, 9)
})
test('остатки: резерв не превышает остаток (перерезерв не даёт отрицательного «доступно»)', () => {
  const { stock } = services(fixture({ tasks: [task({ qty: 50 })] }))
  assert.equal(stock.available('P0001', 'A-1-1'), 0)
})
test('остатки: describeCell для голосового ответа', () => {
  const { stock } = services(fixture())
  assert.equal(stock.describeCell('А-1-2').text, 'В ячейке A-1-2: Товар 2 — 1 шт.')
  assert.equal(stock.describeCell('A-1-10').text, 'В ячейке A-1-10 пусто')
  assert.equal(stock.describeCell('A-9-9').found, false); assert.equal(stock.describeCell('абракадабра').text, 'Адрес не распознан')
})
test('товары: поиск ранжирует точное совпадение, resolveCode различает товар / ячейку / неизвестное', () => {
  const s = fixture(), { catalog } = services(s)
  assert.equal(catalog.search('sku-0002')[0].id, 'P0002')
  assert.equal(catalog.search('товар', { category: 'Нет' }).length, 0)
  const r = catalog.resolveCode(s.products[0].barcode); assert.equal(r.kind, 'product')
  assert.equal(catalog.resolveCode('A-1-1').kind, 'cell')
  assert.equal(catalog.resolveCode('2000000009996').kind, 'unknown')
})
test('сервис ленив: видит свежие данные без пересоздания', () => {
  let s = fixture(); const warehouse = createWarehouseService(() => s)
  assert.equal(warehouse.cells().length, 4); s = fixture({ locations: [loc('A-1-1')] }); assert.equal(warehouse.cells().length, 1)
})
test('CSV остатков: заголовок как в датасете, экранирование', () => {
  const s = fixture(); s.products[0].name = 'Вода, "газ"'
  const csv = stockToCsv(services(s).stock.lines(), s.products)
  assert.ok(csv.startsWith('\uFEFFproduct_id,sku,location_id,quantity,lot')); assert.ok(csv.includes('"Вода, ""газ"""'))
})

// ---------- реестр ----------
const mod = (id: string, requires: string[] = [], pages: Record<string, unknown> = {}): FeatureModule => ({ id, title: id, requires, pages: pages as never, createService: (_g, d) => ({ id, deps: Object.keys(d) }) })
test('реестр: порядок по зависимостям, зависимые получают готовые сервисы', () => {
  const order = orderModules([mod('voice', ['stock']), mod('stock', ['warehouse']), mod('warehouse')]).map((m) => m.id)
  assert.deepEqual(order, ['warehouse', 'stock', 'voice'])
  const sv = buildServices([mod('voice', ['stock']), mod('stock', ['warehouse']), mod('warehouse')], () => fixture()) as unknown as Record<string, { deps: string[] }>
  assert.deepEqual(sv.voice.deps, ['warehouse', 'stock'])
})
test('реестр: нет зависимости, цикл, дубль модуля и дубль пути — понятные ошибки', () => {
  assert.throws(() => orderModules([mod('a', ['zzz'])]), /требует «zzz»/)
  assert.throws(() => orderModules([mod('a', ['b']), mod('b', ['a'])]), /Циклическая/)
  assert.throws(() => orderModules([mod('a'), mod('a')]), /дважды/)
  assert.throws(() => featurePages([mod('a', [], { '/x': 1 }), mod('b', [], { '/x': 2 })]), /занят/)
})

// ---------- коды ----------
test('EAN-13: 95 модулей, охранные и центральный шаблон, невалидный вход отклоняется', () => {
  const m = ean13Modules('2000000000015'); assert.equal(m.length, 95)
  assert.deepEqual(m.slice(0, 3), [1, 0, 1]); assert.deepEqual(m.slice(45, 50), [0, 1, 0, 1, 0]); assert.deepEqual(m.slice(92), [1, 0, 1])
  assert.throws(() => ean13Modules('123')); assert.ok(ean13Svg('2000000000015').includes('EAN-13 2000000000015'))
})
test('QR: размер по версии, слишком длинный текст отклоняется', () => {
  assert.equal(qrMatrix('A-1-1').length, 21); assert.equal(qrMatrix('x'.repeat(30)).length, 29)
  assert.throws(() => qrMatrix('x'.repeat(107))); assert.ok(qrSvg('A-1-1').startsWith('<svg'))
})

// ---------- mock-адаптеры: контрольный сценарий жюри + управление складом ----------
test('mock: сценарий жюри 10/0 → 6/4 → 6/1 не нарушен новыми адаптерами', async () => {
  const data = createMockData(), wh = createMockWarehouse(), cat = createMockCatalog(), st = createMockStock()
  const q = async (loc: string) => (await data.snapshot()).stock.filter((r) => r.locationId === loc).reduce((a, r) => a + r.qty, 0)
  const code = (await data.snapshot()).products.find((p) => p.id === 'P0001')!.barcode
  const run = async (input: Parameters<typeof data.createTask>[0]) => {
    const t = await data.createTask(input, 'op'); assert.ok(t.ok); if (!t.ok) return
    const c = await data.confirmTask(t.data.id, { qty: input.qty, code, operator: 'k' }); assert.ok(c.ok)
    const again = await data.confirmTask(t.data.id, { qty: input.qty, code, operator: 'k' }); assert.ok(again.ok && again.duplicate)
  }
  await run({ type: 'placement', productId: 'P0001', target: 'A-1-1', qty: 10 }); assert.equal(await q('A-1-1'), 10)
  await run({ type: 'move', productId: 'P0001', source: 'A-1-1', target: 'A-1-2', qty: 4 }); assert.deepEqual([await q('A-1-1'), await q('A-1-2')], [6, 4])
  await run({ type: 'pick', productId: 'P0001', source: 'A-1-2', qty: 3 }); assert.deepEqual([await q('A-1-1'), await q('A-1-2')], [6, 1])

  // «Остатки в ячейке А-1-1» → 6
  const c = await st.cell('A-1-1'); assert.ok(c.ok && c.data.used === 6 && c.data.items[0].qty === 6)
  assert.equal((await st.cell('Z-9-9')).ok, false)

  // управление складом
  const r1 = await wh.createCell({ zone: 'C', aisle: 1, rack: 1, capacity: 20, type: 'STORAGE' }); assert.ok(r1.ok)
  assert.equal((await wh.createCell({ zone: 'C', aisle: 1, rack: 1, capacity: 20, type: 'STORAGE' })).ok, false)
  assert.equal((await wh.deleteCell('A-1-1')).ok, false)                       // в ячейке товар
  assert.equal((await wh.updateCell('A-1-1', { capacity: 5 })).ok, false)      // меньше остатка
  assert.ok((await wh.updateCell('A-1-1', { capacity: 200 })).ok)
  assert.ok((await wh.deleteCell('C-1-1')).ok)
  const b = await wh.createCells({ zone: 'D', aisle: 2, rackFrom: 1, rackTo: 3, capacity: 9, type: 'PICK_FACE' }); assert.ok(b.ok && b.data.created.length === 3)

  // товары
  const p = await cat.createProduct({ sku: 'SKU-0101', name: 'Новый', category: 'Тест', unit: 'шт.' }); assert.ok(p.ok)
  if (p.ok) { assert.equal(p.data.id, 'P0101'); assert.equal((await cat.deleteProduct(p.data.id)).ok, true) }
  assert.equal((await cat.deleteProduct('P0001')).ok, false)                    // есть остаток и история
  assert.equal((await cat.updateProduct('P0002', { sku: 'SKU-0001' })).ok, false)  // дубль SKU

  // остатки не пострадали от операций над справочниками
  assert.deepEqual([await q('A-1-1'), await q('A-1-2')], [6, 1])
  const snap = await data.snapshot(); assert.ok(snap.version > 1)
})
