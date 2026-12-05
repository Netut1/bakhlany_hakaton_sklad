import { Pencil, Trash2, MapPin } from 'lucide-react'
import { Button, Modal, Table, type Col } from '../../components/ui'
import { useNav, useServices, useUi, useWms } from '../../module/hooks'
import { useNavigate } from 'react-router-dom'
import type { ProductStockCell } from '../ports'
import { BarcodeImage, Fact, QrImage } from '../shared'

/** Карточка товара: реквизиты, этикетки (EAN-13 + QR) и где товар лежит. Общая для «Товаров» и «Остатков» */
export function ProductDrawer({ productId, onClose, onEdit, onDelete }: { productId: string; onClose: () => void; onEdit?: () => void; onDelete?: () => void }) {
  useWms()   // подписка: карточка обновляется при каждом изменении склада
  const { catalog, stock } = useServices()
  const setCell = useUi((s) => s.setCell)
  const nav = useNavigate()
  const hasMap = useNav().some((i) => i.to === '/map')
  const p = catalog.byId(productId)
  if (!p) return null
  const st = stock.product(productId)
  const cols: Col<ProductStockCell>[] = [
    { key: 'loc', title: 'Ячейка', render: (c) => <b>{c.locationId}</b> },
    { key: 'qty', title: 'Остаток', className: 'text-right', render: (c) => `${c.qty} ${p.unit}` },
    { key: 'res', title: 'В заданиях', className: 'text-right', render: (c) => c.reserved || '—' },
    { key: 'av', title: 'Доступно', className: 'text-right font-semibold', render: (c) => c.available },
  ]
  return (
    <Modal open side onClose={onClose} title={p.name}>
      <div className="space-y-5">
        <div>
          <Fact label="SKU">{p.sku}</Fact><Fact label="Код товара">{p.id}</Fact><Fact label="Категория">{p.category}</Fact>
          <Fact label="Единица">{p.unit}</Fact><Fact label="Штрихкод">{p.barcode}</Fact>
        </div>
        <div className="flex flex-wrap justify-around gap-4">
          <BarcodeImage code={p.barcode} />
          <QrImage text={p.barcode} caption="QR · штрихкод товара" />
        </div>
        <div>
          <h4 className="mb-1 font-bold">Где лежит · всего {st.total} {p.unit}</h4>
          <Table cols={cols} rows={st.cells} empty="На складе нет"
            onRow={(c) => { setCell(c.locationId); if (hasMap) { onClose(); nav('/map') } }} />
          {hasMap && st.cells.length > 0 && <p className="mt-2 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> Клик по строке — показать ячейку на карте</p>}
        </div>
        {(onEdit || onDelete) && (
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            {onDelete && <Button variant="ghost" onClick={onDelete}><Trash2 size={16} /> Удалить</Button>}
            {onEdit && <Button onClick={onEdit}><Pencil size={16} /> Изменить</Button>}
          </div>
        )}
      </div>
    </Modal>
  )
}
