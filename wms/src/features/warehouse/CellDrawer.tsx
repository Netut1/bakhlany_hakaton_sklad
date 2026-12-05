import { MapPin, Pencil, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button, Modal } from '../../components/ui'
import { useNav, useServices, useUi, useWms } from '../../module/hooks'
import { Fact, FillBar, QrImage } from '../shared'
import { CELL_TYPE_LABEL } from './rules'

/** Карточка ячейки: параметры, заполнение, содержимое и QR-этикетка адреса */
export function CellDrawer({ id, onClose, onEdit, onDelete }: { id: string; onClose: () => void; onEdit?: () => void; onDelete?: () => void }) {
  useWms()
  const { warehouse, stock } = useServices()
  const setCell = useUi((s) => s.setCell)
  const nav = useNavigate()
  const hasMap = useNav().some((i) => i.to === '/map')
  const loc = warehouse.cell(id), st = stock.cell(id)
  if (!loc || !st) return null
  return (
    <Modal open side onClose={onClose} title={`Ячейка ${loc.id}`}>
      <div className="space-y-5">
        <div>
          <Fact label="Зона">{loc.zone}</Fact><Fact label="Проход / стеллаж / уровень">{loc.aisle} / {loc.rack} / {loc.level}</Fact>
          <Fact label="Тип">{CELL_TYPE_LABEL[loc.type]}</Fact><Fact label="Вместимость">{loc.capacity} шт.</Fact>
          {st.incoming > 0 && <Fact label="Ожидает размещения">{st.incoming} шт.</Fact>}
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted"><span>Заполнение</span><span>{st.used} из {st.capacity} · свободно {st.free}</span></div>
          <FillBar pct={st.fillPct} />
        </div>
        <div>
          <h4 className="mb-1 font-bold">Содержимое</h4>
          {st.items.length ? st.items.map((i) => (
            <div key={i.productId} className="flex items-baseline justify-between gap-3 border-b border-line py-2 text-sm last:border-0">
              <span className="min-w-0"><span className="block truncate font-semibold">{i.name}</span><span className="text-xs text-muted">{i.sku}{i.reserved > 0 && ` · в заданиях ${i.reserved}`}</span></span>
              <span className="shrink-0 font-extrabold text-primary">{i.qty} {i.unit}</span>
            </div>
          )) : <p className="rounded-xl bg-empty p-3 text-sm text-muted">Ячейка пуста</p>}
        </div>
        <div className="flex justify-center"><QrImage text={loc.id} caption={`QR ячейки ${loc.id}`} /></div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          {hasMap && <Button variant="ghost" onClick={() => { setCell(loc.id); onClose(); nav('/map') }}><MapPin size={16} /> На карте</Button>}
          {onDelete && <Button variant="ghost" onClick={onDelete}><Trash2 size={16} /> Удалить</Button>}
          {onEdit && <Button onClick={onEdit}><Pencil size={16} /> Изменить</Button>}
        </div>
      </div>
    </Modal>
  )
}
