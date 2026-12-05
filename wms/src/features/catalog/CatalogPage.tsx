import { useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button, Card, Input, Select, Table, type Col } from '../../components/ui'
import { useAdapters, useServices, useWms } from '../../module/hooks'
import type { Product } from '../../api/types'
import type { ProductInput } from '../ports'
import { useCanEdit, useMutation } from '../actions'
import { ConfirmDelete } from '../shared'
import { ProductDrawer } from './ProductDrawer'
import { ProductForm } from './ProductForm'

type FormState = { product?: Product } | null

/** Раздел «Товары»: каталог, SKU, штрихкоды и QR. Оператор ищет и смотрит, администратор ведёт справочник */
export default function CatalogPage() {
  useWms()
  const { catalog, stock } = useServices()
  const adapters = useAdapters()
  const canEdit = useCanEdit('catalog')
  const run = useMutation()
  const [q, setQ] = useState(''), [cat, setCat] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(null)
  const [del, setDel] = useState<Product | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = catalog.search(q, { category: cat || undefined })
  const totals = new Map(stock.totalsByProduct().map((t) => [t.productId, t]))

  const save = async (v: ProductInput) => {
    const port = adapters.catalog!, edit = form?.product
    setBusy(true)
    const r = edit
      ? await run(() => port.updateProduct(edit.id, v), { ok: 'Товар сохранён', event: (p) => ({ type: 'product.updated', productId: p.id }) })
      : await run(() => port.createProduct(v), { ok: (p) => `Товар ${p.sku} создан`, event: (p) => ({ type: 'product.created', productId: p.id }) })
    setBusy(false)
    if (r.ok) setForm(null)
  }
  const remove = async () => {
    if (!del) return
    setBusy(true)
    const r = await run(() => adapters.catalog!.deleteProduct(del.id), { ok: 'Товар удалён', event: () => ({ type: 'product.deleted', productId: del.id }) })
    setBusy(false)
    if (r.ok) { setDel(null); setOpen(null) }
  }

  const cols: Col<Product>[] = [
    { key: 'sku', title: 'SKU', render: (p) => <b>{p.sku}</b> },
    { key: 'name', title: 'Наименование' },
    { key: 'category', title: 'Категория' },
    { key: 'barcode', title: 'Штрихкод', render: (p) => <span className="tabular-nums">{p.barcode}</span> },
    { key: 'cells', title: 'Ячеек', className: 'text-right', render: (p) => totals.get(p.id)?.cells ?? 0 },
    { key: 'qty', title: 'Остаток', className: 'text-right font-semibold', render: (p) => `${totals.get(p.id)?.total ?? 0} ${p.unit}` },
    ...(canEdit ? [{
      key: 'act', title: '', className: 'w-20 text-right', render: (p: Product) => (
        <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
          <button aria-label="Изменить" title="Изменить" onClick={() => setForm({ product: p })} className="rounded-lg p-1.5 text-muted hover:bg-accent"><Pencil size={16} /></button>
          <button aria-label="Удалить" title="Удалить" onClick={() => setDel(p)} className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger"><Trash2 size={16} /></button>
        </span>
      ),
    } satisfies Col<Product>] : []),
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Товары</h1>
        {canEdit && <Button onClick={() => setForm({})}><Plus size={16} /> Добавить товар</Button>}
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <div className="min-w-64 max-w-sm flex-1"><Input icon={Search} placeholder="Название, SKU, штрихкод, категория" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="w-48">
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Категория">
              <option value="">Все категории</option>
              {catalog.categories().map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
        </div>
        <Table cols={cols} rows={rows} onRow={(p) => setOpen(p.id)} empty="Ничего не найдено" />
        <p className="mt-3 text-xs text-muted">Товаров: {rows.length} из {catalog.all().length} · клик по строке открывает карточку с этикеткой и ячейками</p>
      </Card>

      {open && <ProductDrawer productId={open} onClose={() => setOpen(null)}
        onEdit={canEdit ? () => setForm({ product: catalog.byId(open) }) : undefined}
        onDelete={canEdit ? () => setDel(catalog.byId(open) ?? null) : undefined} />}
      {form && <ProductForm product={form.product} busy={busy} onSubmit={save} onClose={() => setForm(null)} />}
      <ConfirmDelete open={!!del} title="Удаление товара" what={del ? `товар ${del.sku} «${del.name}»` : ''} blockers={del ? catalog.deleteBlockers(del.id) : []}
        busy={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  )
}
