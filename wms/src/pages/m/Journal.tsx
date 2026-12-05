import { useMemo, useState } from 'react'
import { AlertCircle, ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ChevronDown, type LucideIcon } from 'lucide-react'
import { Badge, Segmented, cx } from '../../components/ui'
import { Chip, MCard } from '../../components/mobile'
import { useWms } from '../../module/hooks'
import { byId, fmtTime } from '../../api/selectors'
import { TASK_LABEL, endpoints, type Operation, type TaskType } from '../../api/types'

const ICON: Record<TaskType, LucideIcon> = { placement: ArrowDownToLine, move: ArrowLeftRight, pick: ArrowUpFromLine }
type F = 'all' | 'done' | 'error'
const FILTERS: { v: F; l: string }[] = [{ v: 'all', l: 'Все' }, { v: 'done', l: 'Выполнено' }, { v: 'error', l: 'Ошибки' }]

const dayLabel = (iso: string) => {
  const d = new Date(iso), now = new Date(), y = new Date(); y.setDate(now.getDate() - 1)
  if (d.toDateString() === now.toDateString()) return 'Сегодня'
  if (d.toDateString() === y.toDateString()) return 'Вчера'
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

/** Журнал операций кладовщика (/m/journal): карточки по дням, фильтр, раскрытие деталей */
export default function MobileJournal() {
  const { operations, products } = useWms()
  const [f, setF] = useState<F>('all')
  const [open, setOpen] = useState<number | null>(null)
  const pm = useMemo(() => byId(products), [products])

  const rows = operations.filter((o) => f === 'all' || o.status === f)
  const groups = useMemo(() => {
    const m = new Map<string, Operation[]>()
    rows.forEach((o) => { const k = dayLabel(o.time); m.set(k, [...(m.get(k) ?? []), o]) })
    return [...m.entries()]
  }, [rows])
  const errors = operations.filter((o) => o.status === 'error').length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Segmented value={f} onChange={setF} options={FILTERS} />
        <span className="text-xs text-muted">{operations.length} оп. · {errors} ош.</span>
      </div>

      {!rows.length && <MCard className="text-center text-muted">Операций пока нет</MCard>}

      {groups.map(([day, ops]) => (
        <section key={day} className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-muted">{day}</h2>
          {ops.map((o) => {
            const Icon = ICON[o.type], p = pm.get(o.productId), e = endpoints(o), isOpen = open === o.id
            return (
              <MCard key={o.id} className={cx('p-0', o.status === 'error' && 'border-danger')}>
                <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : o.id)} aria-expanded={isOpen}>
                  <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl', o.status === 'error' ? 'bg-danger-bg text-danger' : 'bg-accent text-on-accent')}>
                    {o.status === 'error' ? <AlertCircle size={22} /> : <Icon size={22} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{TASK_LABEL[o.type]} · {p?.name ?? o.productId}</span>
                    <span className="block truncate text-sm text-muted">{e.from} → {e.to} · {o.qty} шт.</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-semibold">{fmtTime(o.time)}</span>
                    <ChevronDown size={16} className={cx('text-muted transition-transform', isOpen && 'rotate-180')} />
                  </span>
                </button>
                {isOpen && (
                  <div className="space-y-3 border-t border-line p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2"><Chip>{e.from}</Chip><span className="text-muted">→</span><Chip to>{e.to}</Chip></div>
                    <Badge status={o.status} big />
                    {o.message && <p className="rounded-xl bg-danger-bg p-3 font-semibold text-danger">{o.message}</p>}
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      <dt className="text-muted">Операция</dt><dd>№{o.id}{o.taskId != null && <> · задание #{o.taskId}</>}</dd>
                      <dt className="text-muted">Товар</dt><dd>{p ? `${p.sku} · ${p.name}` : o.productId}</dd>
                      <dt className="text-muted">Исполнитель</dt><dd>{o.operator}</dd>
                      <dt className="text-muted">Дата и время</dt><dd>{new Date(o.time).toLocaleString('ru-RU')}</dd>
                      <dt className="text-muted">Ключ</dt><dd className="break-all"><code>{o.idempotencyKey}</code></dd>
                    </dl>
                  </div>
                )}
              </MCard>
            )
          })}
        </section>
      ))}
    </div>
  )
}
