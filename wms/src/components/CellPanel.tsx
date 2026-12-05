import { Package, Layers } from 'lucide-react'
import { Card } from './ui'
import { useWms } from '../module/hooks'
import { useUi } from '../module/hooks'
import { byId, cellItems } from '../api/selectors'

export function CellPanel() {
  const { locations, stock, products } = useWms()
  const cell = useUi((s) => s.cell)
  const loc = locations.find((l) => l.id === cell)
  const items = cellItems(stock, cell)
  const total = items.reduce((a, r) => a + r.qty, 0)
  const pm = byId(products)
  return (
    <Card title={`Ячейка ${cell}`}>
      {loc && <p className="-mt-2 mb-3 text-xs text-muted">Зона {loc.zone} · {loc.type === 'PICK_FACE' ? 'Зона отбора' : 'Хранение'}</p>}
      {!items.length ? (
        <div className="flex items-center gap-3 rounded-xl bg-empty p-3 text-muted"><Layers size={22} /> Ячейка пуста</div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => {
            const p = pm.get(r.productId)
            return (
              <div key={r.productId} className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-empty"><Package size={22} /></div>
                  <div className="min-w-0"><div className="text-xs text-muted">Товар · {p?.sku}</div><div className="truncate font-bold">{p?.name}</div></div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-empty"><Layers size={22} /></div>
                  <div><div className="text-xs text-muted">Остаток</div><div className="text-xl font-extrabold text-primary">{r.qty} {p?.unit === 'шт.' ? 'шт.' : p?.unit}</div></div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {loc && (
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted"><span>Заполнение</span><span>{total} из {loc.capacity}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-empty"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (total / loc.capacity) * 100)}%` }} /></div>
        </div>
      )}
    </Card>
  )
}
