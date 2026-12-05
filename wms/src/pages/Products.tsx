import { useState } from 'react'
import { Search } from 'lucide-react'
import { Card, Input, Table, type Col } from '../components/ui'
import { useWms } from '../module/hooks'
import { productCells, productQty } from '../api/selectors'
import type { Product } from '../api/types'

export default function Products() {
  const { products, stock } = useWms()
  const [q, setQ] = useState('')
  const s = q.trim().toLowerCase()
  const rows = products.filter((p) => !s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode.includes(s) || p.category.toLowerCase().includes(s))
  const cols: Col<Product>[] = [
    { key: 'sku', title: 'SKU', render: (p) => <b>{p.sku}</b> },
    { key: 'name', title: 'Наименование' },
    { key: 'category', title: 'Категория' },
    { key: 'barcode', title: 'Штрихкод (EAN-13)' },
    { key: 'cells', title: 'Ячеек', render: (p) => productCells(stock, p.id).length },
    { key: 'qty', title: 'Остаток', className: 'text-right font-semibold', render: (p) => `${productQty(stock, p.id)} ${p.unit}` },
  ]
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Товары</h1>
      <Card>
        <div className="mb-3 max-w-sm"><Input icon={Search} placeholder="Название, SKU, штрихкод, категория" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Table cols={cols} rows={rows} empty="Ничего не найдено" />
      </Card>
    </div>
  )
}
