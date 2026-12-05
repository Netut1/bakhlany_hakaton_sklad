import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Download, History, Search } from 'lucide-react'
import { Badge, Button, Card, Input, KpiCard, Modal, Segmented, Table, type Col } from '../components/ui'
import { useWms } from '../module/hooks'
import { byId, fmtTime, isToday } from '../api/selectors'
import { TASK_LABEL, endpoints, type Operation, type TaskType } from '../api/types'
import { downloadText, operationsToCsv } from '../lib/journalCsv'

const TYPES: { v: 'all' | TaskType; l: string }[] = [{ v: 'all', l: 'Все' }, { v: 'placement', l: 'Размещение' }, { v: 'move', l: 'Перемещение' }, { v: 'pick', l: 'Отбор' }]
const STATUSES: { v: 'all' | 'done' | 'error'; l: string }[] = [{ v: 'all', l: 'Все' }, { v: 'done', l: 'Выполнено' }, { v: 'error', l: 'Ошибки' }]
const PERIODS: { v: 'all' | 'today'; l: string }[] = [{ v: 'all', l: 'Всё время' }, { v: 'today', l: 'Сегодня' }]
const PAGE = 100

/** Журнал операций оператора: фильтры, поиск, KPI, карточка операции, экспорт CSV (формат шаблона датасета) */
export default function Journal() {
  const { operations, products, tasks } = useWms()
  const [q, setQ] = useState('')
  const [type, setType] = useState<'all' | TaskType>('all')
  const [status, setStatus] = useState<'all' | 'done' | 'error'>('all')
  const [period, setPeriod] = useState<'all' | 'today'>('all')
  const [limit, setLimit] = useState(PAGE)
  const [sel, setSel] = useState<Operation | null>(null)
  const pm = useMemo(() => byId(products), [products])

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return operations.filter((o) => {
      if (type !== 'all' && o.type !== type) return false
      if (status !== 'all' && o.status !== status) return false
      if (period === 'today' && !isToday(o.time)) return false
      if (!s) return true
      const p = pm.get(o.productId)
      return [p?.name, p?.sku, p?.barcode, o.source, o.target, o.operator, o.message, `#${o.taskId ?? ''}`, `№${o.id}`]
        .some((v) => !!v && v.toLowerCase().includes(s))
    })
  }, [operations, pm, q, type, status, period])

  const done = operations.filter((o) => o.status === 'done').length
  const failed = operations.length - done

  const cols: Col<Operation>[] = [
    { key: 'id', title: '№', render: (o) => <b>{o.id}</b> },
    { key: 'date', title: 'Дата', render: (o) => new Date(o.time).toLocaleDateString('ru-RU') },
    { key: 'time', title: 'Время', render: (o) => fmtTime(o.time) },
    { key: 'type', title: 'Операция', render: (o) => <span className="font-semibold">{TASK_LABEL[o.type]}</span> },
    { key: 'product', title: 'Товар', render: (o) => { const p = pm.get(o.productId); return <div><div>{p?.name ?? o.productId}</div><div className="text-xs text-muted">{p?.sku}</div></div> } },
    { key: 'route', title: 'Откуда → Куда', render: (o) => { const e = endpoints(o); return `${e.from} → ${e.to}` } },
    { key: 'qty', title: 'Кол-во', className: 'text-right', render: (o) => `${o.qty} шт.` },
    { key: 'operator', title: 'Оператор' },
    { key: 'status', title: 'Статус', render: (o) => (
      <div><Badge status={o.status} />{o.message && <div className="mt-1 max-w-xs text-xs text-danger">{o.message}</div>}</div>
    ) },
  ]

  const exportCsv = () => downloadText(`journal_${new Date().toISOString().slice(0, 10)}.csv`, operationsToCsv(rows, products, tasks))
  const reset = () => { setQ(''); setType('all'); setStatus('all'); setPeriod('all') }
  const filtered = q || type !== 'all' || status !== 'all' || period !== 'all'
  const p = sel ? pm.get(sel.productId) : undefined

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Журнал операций</h1>
        <Button variant="ghost" onClick={exportCsv} disabled={!rows.length}><Download size={16} /> Экспорт CSV ({rows.length})</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard icon={History} label="Всего операций" value={operations.length} />
        <KpiCard icon={CheckCircle2} label="Выполнено" value={done} />
        <KpiCard icon={AlertCircle} label="Отклонено проверкой" value={failed} />
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="w-full max-w-xs"><Input icon={Search} placeholder="Товар, SKU, адрес, оператор, №" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} /></div>
          <Segmented value={type} onChange={(v) => { setType(v); setLimit(PAGE) }} options={TYPES} />
          <Segmented value={status} onChange={(v) => { setStatus(v); setLimit(PAGE) }} options={STATUSES} />
          <Segmented value={period} onChange={(v) => { setPeriod(v); setLimit(PAGE) }} options={PERIODS} />
          {filtered && <button onClick={reset} className="text-sm font-semibold text-primary hover:underline">Сбросить</button>}
        </div>
        <Table cols={cols} rows={rows.slice(0, limit)} onRow={setSel} empty={operations.length ? 'По фильтрам ничего не найдено' : 'Операций пока нет'} />
        <div className="mt-3 flex items-center justify-between text-xs text-muted">
          <span>Показано {Math.min(limit, rows.length)} из {rows.length} · клик по строке открывает карточку операции</span>
          {rows.length > limit && <Button variant="ghost" onClick={() => setLimit(limit + PAGE)}>Показать ещё</Button>}
        </div>
      </Card>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `Операция №${sel.id}` : ''} side>
        {sel && (
          <div className="space-y-4">
            <Badge status={sel.status} big />
            {sel.message && <p className="rounded-xl bg-danger-bg p-3 text-sm font-semibold text-danger">{sel.message}</p>}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">Тип</dt><dd className="font-semibold">{TASK_LABEL[sel.type]}</dd>
              <dt className="text-muted">Задание</dt><dd>{sel.taskId != null ? `#${sel.taskId}` : '—'}</dd>
              <dt className="text-muted">Товар</dt><dd>{p ? `${p.sku} · ${p.name}` : sel.productId}</dd>
              <dt className="text-muted">Штрихкод</dt><dd>{p?.barcode ?? '—'}</dd>
              <dt className="text-muted">Откуда</dt><dd>{endpoints(sel).from}</dd>
              <dt className="text-muted">Куда</dt><dd>{endpoints(sel).to}</dd>
              <dt className="text-muted">Количество</dt><dd className="font-semibold">{sel.qty} шт.</dd>
              <dt className="text-muted">Оператор</dt><dd>{sel.operator}</dd>
              <dt className="text-muted">Время</dt><dd>{new Date(sel.time).toLocaleString('ru-RU')}</dd>
              <dt className="text-muted">Ключ идемпотентности</dt><dd className="break-all"><code>{sel.idempotencyKey}</code></dd>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  )
}
