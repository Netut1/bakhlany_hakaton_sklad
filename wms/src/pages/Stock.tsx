import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Card, Input, Table, type Col } from '../components/ui'
import { useWms } from '../module/hooks'
import { useUi } from '../module/hooks'
import { byId } from '../api/selectors'
import type { StockRow } from '../api/types'

export default function Stock() {
  const { stock, products, locations } = useWms()
  const setCell = useUi((s) => s.setCell)
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const pm = byId(products)
  const order = new Map(locations.map((l, i) => [l.id, i]))
  const s = q.trim().toLowerCase()
  const rows = stock
    .filter((r) => r.qty > 0)
    .filter((r) => { const p = pm.get(r.productId); return !s || r.locationId.toLowerCase().includes(s) || !!p && (p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode.includes(s)) })
    .sort((a, b) => order.get(a.locationId)! - order.get(b.locationId)!)
  const cols: Col<StockRow>[] = [
    { key: 'loc', title: 'Ячейка', render: (r) => <b>{r.locationId}</b> },
    { key: 'sku', title: 'SKU', render: (r) => pm.get(r.productId)?.sku },
    { key: 'name', title: 'Товар', render: (r) => pm.get(r.productId)?.name },
    { key: 'lot', title: 'Партия' },
    { key: 'qty', title: 'Остаток', className: 'text-right font-semibold', render: (r) => `${r.qty} ${pm.get(r.productId)?.unit ?? ''}` },
  ]
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Остатки</h1>
      <Card>
        <div className="mb-3 max-w-sm"><Input icon={Search} placeholder="Товар, SKU, штрихкод или ячейка" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Table cols={cols} rows={rows} onRow={(r) => { setCell(r.locationId); nav('/') }} empty="Ничего не найдено" />
        <p className="mt-3 text-xs text-muted">Позиций: {rows.length} · клик по строке открывает ячейку на карте</p>
      </Card>
    </div>
  )
}
