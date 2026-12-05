import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '../../components/ui'
import { Chip, MCard } from '../../components/mobile'
import { useWms } from '../../module/hooks'
import { TASK_LABEL, endpoints } from '../../api/types'

// ВРЕМЕННАЯ версия экрана результата: заменить файлом из полного проекта команды.
export default function TaskResult() {
  const { id } = useParams()
  const nav = useNavigate()
  const task = useWms((s) => s.tasks.find((t) => t.id === Number(id)))
  const product = useWms((s) => s.products.find((p) => p.id === task?.productId))
  if (!task) return <MCard className="text-center text-muted">Задание не найдено</MCard>
  const e = endpoints(task)
  return (
    <div className="space-y-4">
      <MCard className="space-y-3 text-center">
        <CheckCircle2 size={56} className="mx-auto text-ok" />
        <div className="text-xl font-extrabold">{task.status === 'done' ? 'Операция подтверждена' : 'Задание не выполнено'}</div>
        <div className="text-sm text-muted">{TASK_LABEL[task.type]} · {product?.name}</div>
        <div className="flex flex-wrap items-center justify-center gap-2"><Chip>{e.from}</Chip><span className="text-muted">→</span><Chip to>{e.to}</Chip></div>
        <div className="text-3xl font-extrabold">{task.actualQty ?? task.qty} шт.</div>
      </MCard>
      <Button big className="w-full" onClick={() => nav('/m/tasks')}>К заданиям</Button>
      <Button big variant="ghost" className="w-full" onClick={() => nav('/m/journal')}>Журнал</Button>
    </div>
  )
}
