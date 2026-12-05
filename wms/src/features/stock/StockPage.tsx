import { useState } from 'react'
import { Boxes, Download, Package, Percent, Search, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Input, KpiCard, Segmented, Table, type Col } from '../../components/ui'
import { useNav, useServices, useUi, useWms } from '../../module/hooks'
import { downloadText } from '../../lib/journalCsv'
import { ProductDrawer } from '../catalog/ProductDrawer'
import { stockToCsv } from './csv'
import type { ProductTotals, StockLine } from './service'

/** Раздел «Остатки»: текущее количество по адресам и по товарам, резерв под задания, выгрузка CSV */
export default function StockPage() {
  const { products } = useWms()
  const { stock } = useServices()
  const setCell = useUi((s) => s.setCell)
  const nav = useNavigate()
  const hasMap = useNav().some((i) => i.to === '/map')
  const [view, setView] = useState<'cells' | 'products'>('cells')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const pm = new Map(products.map((p) => [p.id, p]))
  const s = q.trim().toLowerCase()
  const match = (productId: string, loc?: string) => {
    const p = pm.get(productId)
    return !s || !!loc && loc.toLowerCase().includes(s) || !!p && [p.name, p.sku, p.barcode, p.category].some((x) => x.toLowerCase().includes(s))
  }
  const sum = stock.summary()
  const lines = stock.lines().filter((l) => match(l.productId, l.locationId))
  const totals = stock.totalsByProduct().filter((t) => match(t.productId)).sort((a, b) => (pm.get(a.productId)?.sku ?? '').localeCompare(pm.get(b.productId)?.sku ?? ''))
  const unit = (id: string) => pm.get(id)?.unit ?? 'шт.'

  const byCell: Col<StockLine>[] = [
    { key: 'loc', title: 'Ячейка', render: (r) => <b>{r.locationId}</b> },
    { key: 'sku', title: 'SKU', render: (r) => pm.get(r.productId)?.sku },
    { key: 'name', title: 'Товар', render: (r) => pm.get(r.productId)?.name },
    { key: 'lot', title: 'Партия', render: (r) => r.lots.join(', ') || '—' },
    { key: 'qty', title: 'Остаток', className: 'text-right font-semibold', render: (r) => `${r.qty} ${unit(r.productId)}` },
    { key: 'res', title: 'В заданиях', className: 'text-right', render: (r) => r.reserved || '—' },
    { key: 'av', title: 'Доступно', className: 'text-right', render: (r) => r.available },
  ]
  const byProduct: Col<ProductTotals>[] = [
    { key: 'sku', title: 'SKU', render: (t) => <b>{pm.get(t.productId)?.sku}</b> },
    { key: 'name', title: 'Товар', render: (t) => pm.get(t.productId)?.name },
    { key: 'cat', title: 'Категория', render: (t) => pm.get(t.productId)?.category },
    { key: 'cells', title: 'Ячеек', className: 'text-right', render: (t) => t.cells },
    { key: 'total', title: 'Остаток', className: 'text-right font-semibold', render: (t) => `${t.total} ${unit(t.productId)}` },
    { key: 'res', title: 'В заданиях', className: 'text-right', render: (t) => t.reserved || '—' },
    { key: 'av', title: 'Доступно', className: 'text-right', render: (t) => t.available },
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Остатки</h1>
        <Button variant="ghost" onClick={() => downloadText('stock.csv', stockToCsv(stock.lines(), products))}><Download size={16} /> Экспорт CSV</Button>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Boxes} label="Единиц на складе" value={sum.units} />
        <KpiCard icon={Package} label="Товарных позиций" value={sum.positions} />
        <KpiCard icon={Percent} label="Ячеек занято" value={`${sum.occupied} / ${sum.cells}`} />
        <KpiCard icon={Lock} label="В активных заданиях" value={sum.reservedUnits} />
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="min-w-64 max-w-sm flex-1"><Input icon={Search} placeholder="Товар, SKU, штрихкод или ячейка" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Segmented value={view} onChange={setView} options={[{ v: 'cells', l: 'По адресам' }, { v: 'products', l: 'По товарам' }]} />
        </div>
        {view === 'cells'
          ? <Table cols={byCell} rows={lines} empty="Ничего не найдено" onRow={(r) => { setCell(r.locationId); if (hasMap) nav('/map') }} />
          : <Table cols={byProduct} rows={totals} empty="Ничего не найдено" onRow={(t) => setOpen(t.productId)} />}
        <p className="mt-3 text-xs text-muted">
          Строк: {view === 'cells' ? lines.length : totals.length} · «В заданиях» — закреплено за невыполненными отбором и перемещением · остатки меняются только подтверждёнными операциями
        </p>
      </Card>
      {open && <ProductDrawer productId={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
