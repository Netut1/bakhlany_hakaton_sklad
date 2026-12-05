import { useState } from 'react'
import { Modal, Button, Input, Select, Segmented } from './ui'
import { useWms } from '../module/hooks'
import { useAuth, useToast } from '../module/hooks'
import { cellQty } from '../api/selectors'
import { TASK_LABEL, type TaskType } from '../api/types'

export function CreateTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { products, locations, stock, createTask } = useWms()
  const user = useAuth((s) => s.user)!
  const push = useToast((s) => s.push)
  const [type, setType] = useState<TaskType>('placement')
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const [source, setSource] = useState('')
  const [target, setTarget] = useState(locations[0]?.id ?? '')
  const [qty, setQty] = useState('')
  const [busy, setBusy] = useState(false)

  const srcOptions = stock.filter((r) => r.productId === productId && r.qty > 0)
  const src = srcOptions.some((r) => r.locationId === source) ? source : srcOptions[0]?.locationId ?? ''
  const avail = srcOptions.find((r) => r.locationId === src)?.qty ?? 0
  const n = Number(qty)

  let error = ''
  if (qty !== '' && (!Number.isInteger(n) || n <= 0)) error = 'Количество должно быть больше 0'
  else if (type !== 'placement' && !src) error = 'Этого товара нет на складе — отбор и перемещение невозможны'
  else if (type !== 'placement' && n > avail) error = `Не больше остатка в ${src}: ${avail} шт.`
  else if (type === 'move' && src === target) error = 'Ячейки «Откуда» и «Куда» должны различаться'
  const valid = qty !== '' && !error

  const submit = async () => {
    setBusy(true)
    const r = await createTask({ type, productId, source: type === 'placement' ? null : src, target: type === 'pick' ? null : target, qty: n }, user.login)
    setBusy(false)
    if (r.ok) { push(`Задание #${r.data.id} создано`, 'ok'); setQty(''); onClose() } else push(r.error, 'err')
  }

  return (
    <Modal open={open} onClose={onClose} title="Создать задание">
      <div className="space-y-4">
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Тип</span>
          <Segmented value={type} onChange={setType} options={(Object.keys(TASK_LABEL) as TaskType[]).map((v) => ({ v, l: TASK_LABEL[v] }))} />
        </div>
        <Select label="Товар" value={productId} onChange={(e) => setProductId(e.target.value)}>
          {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          {type === 'placement'
            ? <Input label="Откуда" value="Приёмка" disabled readOnly />
            : <Select label="Откуда" value={src} onChange={(e) => setSource(e.target.value)} disabled={!srcOptions.length}>
                {!srcOptions.length && <option value="">нет остатка</option>}
                {srcOptions.map((r) => <option key={r.locationId} value={r.locationId}>{r.locationId} — {r.qty} шт.</option>)}
              </Select>}
          {type === 'pick'
            ? <Input label="Куда" value="Выдача" disabled readOnly />
            : <Select label="Куда" value={target} onChange={(e) => setTarget(e.target.value)}>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.id} ({cellQty(stock, l.id)}/{l.capacity})</option>)}
              </Select>}
        </div>
        <Input label="Количество" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0"
          error={error} />
        {type !== 'placement' && src && !error && <p className="-mt-2 text-xs text-muted">Доступно в {src}: {avail} шт.</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} disabled={!valid || busy}>Создать</Button>
        </div>
      </div>
    </Modal>
  )
}
