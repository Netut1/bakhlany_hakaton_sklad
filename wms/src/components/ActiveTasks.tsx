import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Card, Badge, cx } from './ui'
import { CreateTaskModal } from './CreateTaskModal'
import { useWms } from '../module/hooks'
import { byId, taskAddr } from '../api/selectors'
import { TASK_LABEL, type TaskStatus } from '../api/types'

const ORDER: TaskStatus[] = ['in_progress', 'waiting', 'planned']
const DOT: Partial<Record<TaskStatus, string>> = { in_progress: 'bg-ok', waiting: 'bg-info', planned: 'bg-muted' }

export function ActiveTasks() {
  const { tasks, products } = useWms()
  const [open, setOpen] = useState(false)
  const pm = byId(products)
  const active = tasks.filter((t) => t.status !== 'done' && t.status !== 'error').sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.id - a.id)
  return (
    <Card title="Активные задания" action={<Button onClick={() => setOpen(true)}><Plus size={16} /> Создать задание</Button>}>
      <ul className="space-y-3">
        {active.map((t) => (
          <li key={t.id} className="flex items-start gap-2">
            <i className={cx('mt-2 h-2 w-2 shrink-0 rounded-full', DOT[t.status])} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm"><b>#{t.id}</b> <span className="font-semibold">{t.title ?? TASK_LABEL[t.type]}</span></div>
              <div className="truncate text-xs text-muted">{pm.get(t.productId)?.name}, {t.qty} шт. • {taskAddr(t)}</div>
            </div>
            <Badge status={t.status} />
          </li>
        ))}
        {!active.length && <li className="py-4 text-center text-sm text-muted">Активных заданий нет</li>}
      </ul>
      <CreateTaskModal open={open} onClose={() => setOpen(false)} />
    </Card>
  )
}
