import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Button, Card, Input, Table, cx, type Col } from '../../components/ui'
import { useWms } from '../../store/wms'
import { ROLE_LABEL } from '../../config/nav'
import { byId, cellQty } from '../../api/selectors'
import { TASK_LABEL } from '../../api/types'

type Row = Record<string, string | number>
interface Tbl { key: string; title: string; cols: [string, string][]; rows: Row[] }
const STATUS_RU = { planned: 'Планируется', waiting: 'Ожидает', in_progress: 'В работе', done: 'Выполнено', error: 'Ошибка' }
const PAGE = 20

export default function DbPage() {
  const { products, locations, stock, tasks, operations } = useWms()
  const [key, setKey] = useState('products'), [q, setQ] = useState(''), [page, setPage] = useState(0)

  const tables = useMemo<Tbl[]>(() => {
    const pm = byId(products), fmt = (iso: string) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
    return [
      { key: 'products', title: 'Товары', cols: [['id', 'ID'], ['sku', 'SKU'], ['name', 'Наименование'], ['category', 'Категория'], ['unit', 'Ед.'], ['barcode', 'Штрихкод']], rows: products.map((p) => ({ ...p })) },
      { key: 'locations', title: 'Ячейки', cols: [['id', 'Адрес'], ['zone', 'Зона'], ['aisle', 'Проход'], ['rack', 'Стеллаж'], ['level', 'Уровень'], ['capacity', 'Вместимость'], ['type', 'Тип'], ['used', 'Занято']], rows: locations.map((l) => ({ ...l, used: cellQty(stock, l.id) })) },
      { key: 'stock', title: 'Остатки', cols: [['locationId', 'Ячейка'], ['sku', 'SKU'], ['name', 'Товар'], ['qty', 'Количество'], ['lot', 'Партия']], rows: stock.filter((r) => r.qty > 0).map((r) => ({ ...r, sku: pm.get(r.productId)?.sku ?? '', name: pm.get(r.productId)?.name ?? '' })) },
      { key: 'tasks', title: 'Задания', cols: [['id', '№'], ['type', 'Тип'], ['product', 'Товар'], ['source', 'Откуда'], ['target', 'Куда'], ['qty', 'Кол-во'], ['status', 'Статус'], ['created', 'Создано']],
        rows: tasks.map((t) => ({ id: t.id, type: TASK_LABEL[t.type], product: pm.get(t.productId)?.name ?? '', source: t.source ?? 'Приёмка', target: t.target ?? 'Выдача', qty: t.qty, status: STATUS_RU[t.status], created: fmt(t.createdAt) })) },
      { key: 'journal', title: 'Журнал', cols: [['id', '№'], ['time', 'Время'], ['type', 'Операция'], ['product', 'Товар'], ['route', 'Откуда → Куда'], ['qty', 'Кол-во'], ['status', 'Статус'], ['operator', 'Оператор']],
        rows: operations.map((o) => ({ id: o.id, time: fmt(o.time), type: TASK_LABEL[o.type], product: pm.get(o.productId)?.name ?? '', route: `${o.source ?? 'Приёмка'} → ${o.target ?? 'Выдача'}`, qty: o.qty, status: o.status === 'done' ? 'Выполнено' : 'Ошибка', operator: o.operator })) },
      { key: 'users', title: 'Пользователи', cols: [['login', 'Логин'], ['name', 'Имя'], ['role', 'Роль'], ['ui', 'Интерфейс']],
        rows: (['admin', 'operator', 'keeper'] as const).map((r) => ({ login: r, name: ROLE_LABEL[r], role: r, ui: r === 'keeper' ? 'Mobile (PWA)' : 'Desktop' })) },
    ]
  }, [products, locations, stock, tasks, operations])

  const cur = tables.find((t) => t.key === key)!
  const s = q.trim().toLowerCase()
  const rows = cur.rows.filter((r) => !s || Object.values(r).some((v) => String(v).toLowerCase().includes(s)))
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), p = Math.min(page, pages - 1)
  const cols: Col<Row>[] = cur.cols.map(([k, title]) => ({ key: k, title }))

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">База данных</h1>
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <Card title="Таблицы">
          <ul className="space-y-1">
            {tables.map((t) => (
              <li key={t.key}>
                <button onClick={() => { setKey(t.key); setQ(''); setPage(0) }}
                  className={cx('flex h-11 w-full items-center justify-between rounded-xl px-3 text-sm font-semibold', t.key === key ? 'bg-accent text-on-accent' : 'hover:bg-empty')}>
                  {t.title}<span className="tabular-nums text-muted">{t.rows.length}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={cur.title}>
          <div className="mb-3 max-w-sm"><Input icon={Search} placeholder="Поиск по таблице" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
          <Table cols={cols} rows={rows.slice(p * PAGE, p * PAGE + PAGE)} empty="Ничего не найдено" />
          <div className="mt-3 flex items-center justify-between text-sm text-muted">
            <span>{rows.length ? `${p * PAGE + 1}–${Math.min(rows.length, p * PAGE + PAGE)} из ${rows.length}` : '0 записей'}</span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setPage(p - 1)} disabled={p === 0}>Назад</Button>
              <Button variant="ghost" onClick={() => setPage(p + 1)} disabled={p >= pages - 1}>Вперёд</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
