import { useNavigate, useParams, Navigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { Button } from '../../components/ui'
import { MCard } from '../../components/mobile'
import { useWms } from '../../store/wms'
import { byId } from '../../api/selectors'

export default function TaskResult() {
  const tid = Number(useParams().id)
  const { tasks, products, stock } = useWms()
  const nav = useNavigate()
  const t = tasks.find((x) => x.id === tid)
  if (!t) return <Navigate to="/m/tasks" replace />
  if (t.status !== 'done') return <Navigate to={`/m/tasks/${tid}`} replace />

  const p = byId(products).get(t.productId), q = t.actualQty ?? t.qty
  const text = t.type === 'placement' ? `Размещено ${q} шт. в ${t.target}`
    : t.type === 'move' ? `Перемещено ${q} шт. из ${t.source} в ${t.target}` : `Отобрано ${q} шт. из ${t.source}`
  const cells = [t.source, t.target].filter(Boolean) as string[]
  const qtyIn = (c: string) => stock.find((r) => r.productId === t.productId && r.locationId === c)?.qty ?? 0
  const rank = { in_progress: 0, waiting: 1, planned: 2, done: 9, error: 9 } as const
  const next = tasks.filter((x) => x.status !== 'done' && x.status !== 'error').sort((a, b) => rank[a.status] - rank[b.status] || b.id - a.id)[0]

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 pt-6 text-center">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-primary text-white"><Check size={56} strokeWidth={3} /></div>
        <h2 className="text-2xl font-extrabold">{text}</h2>
        <p className="text-base text-muted">{p?.name} · {p?.sku}</p>
        <MCard className="text-left">
          <div className="mb-2 text-base font-bold">Новые остатки</div>
          {cells.map((c) => (
            <div key={c} className="flex items-center justify-between border-t border-line py-3 first:border-0">
              <span className="text-lg font-extrabold">{c}</span><span className="text-xl font-extrabold tabular-nums text-primary">{qtyIn(c)} шт.</span>
            </div>
          ))}
        </MCard>
      </div>
      <div className="mt-4 grid gap-3">
        {next
          ? <Button big onClick={() => nav(`/m/tasks/${next.id}`)}>Следующее задание · #{next.id}</Button>
          : <p className="text-center text-base text-muted">Больше заданий нет</p>}
        <Button big variant="ghost" onClick={() => nav('/m/tasks')}>К списку</Button>
      </div>
    </div>
  )
}
