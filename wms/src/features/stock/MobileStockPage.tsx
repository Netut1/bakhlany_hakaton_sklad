import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '../../components/ui'
import { Chip, MCard } from '../../components/mobile'
import { useServices, useWms } from '../../module/hooks'
import type { CellStock } from '../ports'

/** «Остатки» кладовщика: введите адрес («А-1-1») или товар. Тот же сервис, что у голосового запроса: describeCell */
export default function MobileStockPage() {
  useWms()
  const { warehouse, stock, catalog } = useServices()
  const [q, setQ] = useState('')
  const text = q.trim()
  const loc = text ? warehouse.resolveAddress(text) : undefined
  const asAddress = text ? warehouse.parseAddress(text) : null

  const cellCard = (c: CellStock) => (
    <MCard key={c.locationId} className="space-y-2">
      <div className="flex items-center justify-between"><Chip>{c.locationId}</Chip><span className="text-sm text-muted">{c.used} из {c.capacity}</span></div>
      {c.items.length ? c.items.map((i) => (
        <div key={i.productId} className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-semibold">{i.name}</span><span className="shrink-0 text-xl font-extrabold text-primary">{i.qty} {i.unit}</span>
        </div>
      )) : <p className="text-muted">Ячейка пуста</p>}
    </MCard>
  )

  let body
  if (loc) body = cellCard(stock.cell(loc.id)!)
  else if (asAddress) body = <MCard className="text-center text-muted">Ячейка {asAddress} не найдена</MCard>
  else if (text) {
    const found = catalog.search(text, { limit: 20 })
    body = found.length ? found.map((p) => {
      const st = stock.product(p.id)
      return (
        <MCard key={p.id} className="space-y-2">
          <div><div className="font-bold">{p.name}</div><div className="text-sm text-muted">{p.sku} · всего {st.total} {p.unit}</div></div>
          <div className="flex flex-wrap gap-2">{st.cells.map((c) => <button key={c.locationId} onClick={() => setQ(c.locationId)}><Chip>{c.locationId} · {c.qty}</Chip></button>)}{!st.cells.length && <span className="text-muted">Нет на складе</span>}</div>
        </MCard>
      )
    }) : <MCard className="text-center text-muted">Ничего не найдено</MCard>
  } else {
    const busy = warehouse.cells().map((l) => stock.cell(l.id)!).filter((c) => c.used > 0)
    body = busy.length ? busy.map(cellCard) : <MCard className="text-center text-muted">Склад пуст</MCard>
  }
  return (
    <div className="space-y-3">
      <Input big icon={Search} placeholder="Адрес ячейки или товар" value={q} onChange={(e) => setQ(e.target.value)} />
      {body}
    </div>
  )
}
