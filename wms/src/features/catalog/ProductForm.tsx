import { useMemo, useState } from 'react'
import { Button, Input, Modal, Select } from '../../components/ui'
import { useServices, useWms } from '../../module/hooks'
import type { Product } from '../../api/types'
import type { ProductInput } from '../ports'
import { UNITS, checkProduct } from './rules'

/** Форма создания / редактирования карточки товара. Ошибки считаются теми же правилами, что на сервере */
export function ProductForm({ product, busy, onSubmit, onClose }: { product?: Product; busy?: boolean; onSubmit: (v: ProductInput) => void; onClose: () => void }) {
  const { products } = useWms()
  const { catalog } = useServices()
  const next = useMemo(() => catalog.nextIds(), [catalog])
  const [v, setV] = useState<ProductInput>(() => product
    ? { sku: product.sku, name: product.name, category: product.category, unit: product.unit, barcode: product.barcode }
    : { sku: next.sku, name: '', category: '', unit: 'шт.', barcode: '' })
  const [tried, setTried] = useState(false)
  const { errors } = checkProduct(v, products, product, next.id)
  const set = (k: keyof ProductInput) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  const err = (k: keyof ProductInput) => (tried ? errors[k] : undefined)
  const submit = () => { setTried(true); if (!Object.keys(errors).length) onSubmit(v) }
  const cats = catalog.categories()

  return (
    <Modal open onClose={onClose} title={product ? `Товар ${product.sku}` : 'Новый товар'}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="SKU" value={v.sku} onChange={set('sku')} error={err('sku')} />
          <Select label="Единица" value={v.unit} onChange={set('unit')}>
            {[...new Set([...UNITS, v.unit])].map((u) => <option key={u} value={u}>{u}</option>)}
          </Select>
        </div>
        <Input label="Наименование" value={v.name} onChange={set('name')} error={err('name')} autoFocus />
        <div>
          <Input label="Категория" list="wms-categories" value={v.category} onChange={set('category')} error={err('category')} />
          <datalist id="wms-categories">{cats.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <div>
          <Input label="Штрихкод EAN-13" inputMode="numeric" value={v.barcode ?? ''} onChange={set('barcode')} error={err('barcode')}
            placeholder={product ? '' : `пусто — присвоится ${next.barcode}`} />
          {!product && <p className="mt-1 text-xs text-muted">12 цифр — контрольная цифра добавится сама. Пусто — внутренний код склада.</p>}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} disabled={busy}>{product ? 'Сохранить' : 'Создать товар'}</Button>
        </div>
      </div>
    </Modal>
  )
}
