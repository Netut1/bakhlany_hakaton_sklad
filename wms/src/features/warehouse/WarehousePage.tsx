import { useState } from 'react'
import { Boxes, Grid3x3, Layers, Percent, Pencil, Plus, Rows3, Search, Trash2 } from 'lucide-react'
import { Button, Card, Input, KpiCard, Segmented, Table, cx, type Col } from '../../components/ui'
import { useAdapters, useServices, useWms } from '../../module/hooks'
import type { Location } from '../../api/types'
import { useCanEdit, useMutation } from '../actions'
import { plural } from '../format'
import { ConfirmDelete, FillBar } from '../shared'
import { CellBatchForm, CellCreateForm, CellEditForm } from './CellForms'
import { CellDrawer } from './CellDrawer'
import { CELL_TYPE_LABEL } from './rules'

type Modalx = { kind: 'create' } | { kind: 'batch' } | { kind: 'edit'; id: string } | null

/** Раздел «Склад»: зоны, проходы, ячейки и их вместимость. Оператор смотрит, администратор настраивает конфигурацию ячеек */
export default function WarehousePage() {
  useWms()
  const { warehouse, stock } = useServices()
  const adapters = useAdapters()
  const canEdit = useCanEdit('warehouse')
  const run = useMutation()
  const [zone, setZone] = useState(''), [q, setQ] = useState('')
  const [state, setState] = useState<'all' | 'busy' | 'empty'>('all')
  const [type, setType] = useState<'all' | Location['type']>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [modal, setModal] = useState<Modalx>(null)
  const [del, setDel] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const zones = warehouse.zones(), totals = warehouse.totals()
  const used = new Map<string, number>(); for (const l of stock.lines()) used.set(l.locationId, (used.get(l.locationId) ?? 0) + l.qty)
  const s = q.trim().toLowerCase()
  const rows = warehouse.cells().filter((l) =>
    (!zone || l.zone === zone) && (type === 'all' || l.type === type) &&
    (state === 'all' || (state === 'busy') === ((used.get(l.id) ?? 0) > 0)) && (!s || l.id.toLowerCase().includes(s)))

  const done = async (p: Promise<{ ok: boolean }>) => { setBusy(true); const r = await p; setBusy(false); if (r.ok) setModal(null); return r }
  const port = () => adapters.warehouse!

  const cols: Col<Location>[] = [
    { key: 'id', title: 'Адрес', render: (l) => <b>{l.id}</b> },
    { key: 'zone', title: 'Зона' }, { key: 'aisle', title: 'Проход' }, { key: 'rack', title: 'Стеллаж' }, { key: 'level', title: 'Ур.' },
    { key: 'type', title: 'Тип', render: (l) => CELL_TYPE_LABEL[l.type] },
    { key: 'cap', title: 'Вместимость', className: 'text-right', render: (l) => `${l.capacity} шт.` },
    { key: 'used', title: 'Занято', className: 'text-right font-semibold', render: (l) => used.get(l.id) ?? 0 },
    { key: 'fill', title: 'Заполнение', className: 'w-36', render: (l) => <FillBar pct={Math.min(100, Math.round(((used.get(l.id) ?? 0) / l.capacity) * 100))} /> },
    ...(canEdit ? [{
      key: 'act', title: '', className: 'w-20 text-right', render: (l: Location) => (
        <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
          <button aria-label="Изменить" title="Изменить" onClick={() => setModal({ kind: 'edit', id: l.id })} className="rounded-lg p-1.5 text-muted hover:bg-accent"><Pencil size={16} /></button>
          <button aria-label="Удалить" title="Удалить" onClick={() => setDel(l.id)} className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger"><Trash2 size={16} /></button>
        </span>
      ),
    } satisfies Col<Location>] : []),
  ]
  const editing = modal?.kind === 'edit' ? warehouse.cell(modal.id) : undefined

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Склад</h1>
        {canEdit && <div className="flex gap-2"><Button variant="ghost" onClick={() => setModal({ kind: 'batch' })}><Rows3 size={16} /> Ряд ячеек</Button><Button onClick={() => setModal({ kind: 'create' })}><Plus size={16} /> Добавить ячейку</Button></div>}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Layers} label="Зон" value={totals.zones} />
        <KpiCard icon={Grid3x3} label="Ячеек" value={totals.cells} />
        <KpiCard icon={Boxes} label="Ячеек занято" value={`${totals.occupied} / ${totals.cells}`} />
        <KpiCard icon={Percent} label="Заполнение склада" value={`${totals.fillPct}%`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {zones.map((z) => (
          <button key={z.zone} onClick={() => setZone(zone === z.zone ? '' : z.zone)} aria-pressed={zone === z.zone}
            className={cx('rounded-card border bg-card p-4 text-left shadow-card transition-colors hover:bg-accent/40', zone === z.zone ? 'border-primary ring-2 ring-primary/30' : 'border-line')}>
            <div className="flex items-baseline justify-between"><span className="text-2xl font-extrabold">Зона {z.zone}</span><span className="text-sm text-muted">{z.fillPct}%</span></div>
            <p className="mb-2 text-sm text-muted">{z.cells} {plural(z.cells, ['ячейка', 'ячейки', 'ячеек'])} · {z.aisles.length} {plural(z.aisles.length, ['проход', 'прохода', 'проходов'])} · занято {z.occupied}</p>
            <FillBar pct={z.fillPct} />
            <p className="mt-1 text-xs text-muted">{z.used} из {z.capacity} шт.</p>
          </button>
        ))}
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="min-w-56 max-w-xs flex-1"><Input icon={Search} placeholder="Адрес ячейки" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Segmented value={state} onChange={setState} options={[{ v: 'all', l: 'Все' }, { v: 'busy', l: 'Занятые' }, { v: 'empty', l: 'Пустые' }]} />
          <Segmented value={type} onChange={setType} options={[{ v: 'all', l: 'Любой тип' }, { v: 'PICK_FACE', l: 'Отбор' }, { v: 'STORAGE', l: 'Хранение' }]} />
          {zone && <button onClick={() => setZone('')} className="text-sm font-semibold text-primary hover:underline">Зона {zone} · показать все</button>}
        </div>
        <Table cols={cols} rows={rows} onRow={(l) => setOpen(l.id)} empty="Ячеек с такими условиями нет" />
        <p className="mt-3 text-xs text-muted">Ячеек: {rows.length} из {totals.cells} · клик по строке открывает карточку с содержимым и QR-этикеткой</p>
      </Card>

      {open && <CellDrawer id={open} onClose={() => setOpen(null)}
        onEdit={canEdit ? () => setModal({ kind: 'edit', id: open }) : undefined} onDelete={canEdit ? () => setDel(open) : undefined} />}

      {modal?.kind === 'create' && <CellCreateForm zone={zone || undefined} busy={busy} onClose={() => setModal(null)}
        onSubmit={(v) => done(run(() => port().createCell(v), { ok: (l) => `Ячейка ${l.id} создана`, event: (l) => ({ type: 'cell.created', ids: [l.id] }) }))} />}
      {modal?.kind === 'batch' && <CellBatchForm zone={zone || undefined} busy={busy} onClose={() => setModal(null)}
        onSubmit={(v) => done(run(() => port().createCells(v), {
          ok: (r) => `Создано ячеек: ${r.created.length}${r.skipped.length ? `, пропущено: ${r.skipped.length}` : ''}`,
          event: (r) => ({ type: 'cell.created', ids: r.created }),
        }))} />}
      {editing && <CellEditForm cell={editing} used={used.get(editing.id) ?? 0} busy={busy} onClose={() => setModal(null)}
        onSubmit={(p) => done(run(() => port().updateCell(editing.id, p), { ok: `Ячейка ${editing.id} сохранена`, event: () => ({ type: 'cell.updated', id: editing.id }) }))} />}
      <ConfirmDelete open={!!del} title="Удаление ячейки" what={`ячейку ${del}`} blockers={del ? warehouse.deleteBlockers(del) : []} busy={busy}
        onClose={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return
          setBusy(true)
          const r = await run(() => port().deleteCell(del), { ok: `Ячейка ${del} удалена`, event: () => ({ type: 'cell.deleted', id: del }) })
          setBusy(false); if (r.ok) { setDel(null); setOpen(null) }
        }} />
    </div>
  )
}
