import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Card, Badge, Segmented, Table, type Col } from '../components/ui'
import { CreateTaskModal } from '../components/CreateTaskModal'
import { useWms } from '../module/hooks'
import { byId, fmtTime } from '../api/selectors'
import { TASK_LABEL, endpoints, type Task, type TaskStatus } from '../api/types'

const FILTERS: { v: 'all' | TaskStatus; l: string }[] = [
  { v: 'all', l: 'Все' }, { v: 'in_progress', l: 'В работе' }, { v: 'waiting', l: 'Ожидает' }, { v: 'planned', l: 'Планируется' }, { v: 'done', l: 'Выполнено' },
]

export default function Tasks() {
  const { tasks, products } = useWms()
  const [f, setF] = useState<'all' | TaskStatus>('all')
  const [open, setOpen] = useState(false)
  const pm = byId(products)
  const cols: Col<Task>[] = [
    { key: 'id', title: '№', render: (t) => <b>#{t.id}</b> },
    { key: 'type', title: 'Тип', render: (t) => t.title ?? TASK_LABEL[t.type] },
    { key: 'product', title: 'Товар', render: (t) => pm.get(t.productId)?.name },
    { key: 'route', title: 'Откуда → Куда', render: (t) => { const e = endpoints(t); return `${e.from} → ${e.to}` } },
    { key: 'qty', title: 'Количество', render: (t) => `${t.qty} шт.` },
    { key: 'created', title: 'Создано', render: (t) => fmtTime(t.createdAt) },
    { key: 'status', title: 'Статус', render: (t) => <Badge status={t.status} /> },
  ]
  const rows = tasks.filter((t) => f === 'all' || t.status === f)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Задания</h1>
        <Button onClick={() => setOpen(true)}><Plus size={16} /> Создать задание</Button>
      </div>
      <Card>
        <Segmented value={f} onChange={setF} options={FILTERS} className="mb-3" />
        <Table cols={cols} rows={rows} empty="Заданий с таким статусом нет" />
      </Card>
      <CreateTaskModal open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
