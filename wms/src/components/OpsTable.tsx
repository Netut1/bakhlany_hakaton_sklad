import { useMemo } from 'react'
import { Table, Badge, type Col } from './ui'
import { useWms } from '../module/hooks'
import { byId, fmtTime } from '../api/selectors'
import { TASK_LABEL, endpoints, type Operation } from '../api/types'

export function OpsTable({ ops, full }: { ops: Operation[]; full?: boolean }) {
  const products = useWms((s) => s.products)
  const pm = useMemo(() => byId(products), [products])
  const cols: Col<Operation>[] = [
    ...(full ? [{ key: 'date', title: 'Дата', render: (o: Operation) => new Date(o.time).toLocaleDateString('ru-RU') }] : []),
    { key: 'time', title: 'Время', render: (o) => fmtTime(o.time) },
    { key: 'type', title: 'Операция', render: (o) => <span className="font-semibold">{TASK_LABEL[o.type]}</span> },
    ...(full ? [{ key: 'product', title: 'Товар', render: (o: Operation) => pm.get(o.productId)?.name }] : []),
    { key: 'route', title: 'Откуда → Куда', render: (o) => { const e = endpoints(o); return `${e.from} → ${e.to}` } },
    { key: 'qty', title: 'Количество', render: (o) => `${o.qty} шт.` },
    ...(full ? [{ key: 'operator', title: 'Оператор' }] : []),
    { key: 'status', title: 'Статус', render: (o) => (
      <div><Badge status={o.status} />{full && o.message && <div className="mt-1 max-w-xs text-xs text-danger">{o.message}</div>}</div>
    ) },
  ]
  return <Table cols={cols} rows={ops} empty="Операций пока нет" />
}
