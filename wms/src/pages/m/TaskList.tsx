import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Badge, cx } from '../../components/ui'
import { Chip, MCard } from '../../components/mobile'
import { useWms } from '../../store/wms'
import { byId } from '../../api/selectors'
import { TASK_LABEL, endpoints, type Task } from '../../api/types'

type Seg = 'new' | 'work' | 'done'
const SEGS: { v: Seg; l: string }[] = [{ v: 'new', l: 'Новые' }, { v: 'work', l: 'В работе' }, { v: 'done', l: 'Выполнены' }]
const inSeg = (t: Task, s: Seg) => s === 'new' ? t.status === 'planned' || t.status === 'waiting' : s === 'work' ? t.status === 'in_progress' : t.status === 'done'

export default function TaskList() {
  const { tasks, products } = useWms()
  const [seg, setSeg] = useState<Seg>('new')
  const nav = useNavigate()
  const pm = byId(products)
  const rows = tasks.filter((t) => inSeg(t, seg))
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-empty p-1">
        {SEGS.map((s) => (
          <button key={s.v} onClick={() => setSeg(s.v)}
            className={cx('h-12 rounded-lg text-base font-semibold', seg === s.v ? 'bg-primary text-white' : 'text-muted')}>
            {s.l} <span className="tabular-nums opacity-80">{tasks.filter((t) => inSeg(t, s.v)).length}</span>
          </button>
        ))}
      </div>
      {rows.map((t) => {
        const p = pm.get(t.productId), e = endpoints(t)
        return (
          <button key={t.id} onClick={() => nav(`/m/tasks/${t.id}`)} className="block w-full text-left">
            <MCard className="active:bg-accent">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-extrabold">#{t.id} · {TASK_LABEL[t.type]}</span>
                <Badge status={t.status} big />
              </div>
              <div className="mt-2 text-base font-semibold">{p?.name}</div>
              <div className="text-base text-muted">{p?.sku}</div>
              <div className="mt-3 flex items-center gap-2">
                <Chip>{e.from}</Chip><ArrowRight size={20} className="shrink-0 text-muted" /><Chip to>{e.to}</Chip>
                <span className="ml-auto text-xl font-extrabold tabular-nums">{t.qty}&nbsp;шт.</span>
              </div>
            </MCard>
          </button>
        )
      })}
      {!rows.length && <p className="py-12 text-center text-base text-muted">В этом разделе заданий нет</p>}
    </div>
  )
}
