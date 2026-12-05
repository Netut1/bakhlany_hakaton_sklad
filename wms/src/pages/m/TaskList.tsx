import { useNavigate } from 'react-router-dom'
import { Badge, cx } from '../../components/ui'
import { Chip, MCard } from '../../components/mobile'
import { useWms } from '../../module/hooks'
import { byId } from '../../api/selectors'
import { TASK_LABEL, endpoints, type TaskStatus } from '../../api/types'

// ВРЕМЕННАЯ минимальная версия списка заданий кладовщика: заменить файлом из полного проекта команды.
const ORDER: TaskStatus[] = ['in_progress', 'waiting', 'planned', 'done', 'error']

export default function TaskList() {
  const { tasks, products } = useWms()
  const nav = useNavigate()
  const pm = byId(products)
  const rows = [...tasks].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.id - a.id)
  return (
    <div className="space-y-3">
      {rows.map((t) => {
        const e = endpoints(t)
        return (
          <button key={t.id} onClick={() => nav(`/m/tasks/${t.id}`)} className="block w-full text-left">
            <MCard className={cx('space-y-2', t.status === 'done' && 'opacity-70')}>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">#{t.id} · {t.title ?? TASK_LABEL[t.type]}</span>
                <Badge status={t.status} />
              </div>
              <div className="font-bold">{pm.get(t.productId)?.name} <span className="font-normal text-muted">· {t.qty} шт.</span></div>
              <div className="flex flex-wrap items-center gap-2"><Chip>{e.from}</Chip><span className="text-muted">→</span><Chip to>{e.to}</Chip></div>
            </MCard>
          </button>
        )
      })}
      {!rows.length && <MCard className="text-center text-muted">Заданий пока нет</MCard>}
    </div>
  )
}
