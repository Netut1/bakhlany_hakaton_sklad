import { useMemo, useState } from 'react'
import { Button, Input, Modal, Select } from '../../components/ui'
import { useServices, useWms } from '../../module/hooks'
import type { Location } from '../../api/types'
import type { CellBatchInput, CellInput, CellPatch, CellType } from '../ports'
import { CELL_TYPES, CELL_TYPE_LABEL, checkCell, checkCellPatch, planBatch } from './rules'

const n = (s: string) => (s.trim() === '' ? NaN : Number(s))
const TypeSelect = ({ value, onChange }: { value: CellType; onChange: (t: CellType) => void }) => (
  <Select label="Тип ячейки" value={value} onChange={(e) => onChange(e.target.value as CellType)}>
    {CELL_TYPES.map((t) => <option key={t} value={t}>{CELL_TYPE_LABEL[t]}</option>)}
  </Select>
)
const Actions = ({ onClose, onSubmit, busy, label }: { onClose: () => void; onSubmit: () => void; busy?: boolean; label: string }) => (
  <div className="flex justify-end gap-2 pt-1"><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={onSubmit} disabled={busy}>{label}</Button></div>
)

/** Новая ячейка: зона + проход + стеллаж дают адрес, например A-1-21 */
export function CellCreateForm({ zone, busy, onSubmit, onClose }: { zone?: string; busy?: boolean; onSubmit: (v: CellInput) => void; onClose: () => void }) {
  const { locations } = useWms()
  const { warehouse } = useServices()
  const z0 = zone ?? warehouse.zones()[0]?.zone ?? 'A'
  const [f, setF] = useState({ zone: z0, aisle: '1', rack: String(warehouse.nextRack(z0, 1)), level: '1', capacity: '100', type: 'STORAGE' as CellType })
  const [tried, setTried] = useState(false)
  const input: CellInput = { zone: f.zone, aisle: n(f.aisle), rack: n(f.rack), level: n(f.level), capacity: n(f.capacity), type: f.type }
  const { errors, value } = checkCell(input, locations)
  const e = (k: string) => (tried ? errors[k] : undefined)
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value })
  return (
    <Modal open onClose={onClose} title="Новая ячейка">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Input label="Зона" value={f.zone} onChange={set('zone')} error={e('zone')} maxLength={1} />
          <Input label="Проход" inputMode="numeric" value={f.aisle} onChange={set('aisle')} error={e('aisle')} />
          <Input label="Стеллаж" inputMode="numeric" value={f.rack} onChange={set('rack')} error={e('rack')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Вместимость, шт." inputMode="numeric" value={f.capacity} onChange={set('capacity')} error={e('capacity')} />
          <Input label="Уровень" inputMode="numeric" value={f.level} onChange={set('level')} error={e('level')} />
        </div>
        <TypeSelect value={f.type} onChange={(type) => setF({ ...f, type })} />
        <p className="text-sm text-muted">Адрес ячейки: <b className="text-fg">{value?.id ?? '—'}</b> · после создания адрес не меняется</p>
        <Actions onClose={onClose} busy={busy} label="Создать ячейку" onSubmit={() => { setTried(true); if (value) onSubmit(input) }} />
      </div>
    </Modal>
  )
}

/** Пакет ячеек: стеллажи «с … по» в одном проходе. Уже существующие пропускаются */
export function CellBatchForm({ zone, busy, onSubmit, onClose }: { zone?: string; busy?: boolean; onSubmit: (v: CellBatchInput) => void; onClose: () => void }) {
  const { locations } = useWms()
  const { warehouse } = useServices()
  const z0 = zone ?? warehouse.zones()[0]?.zone ?? 'A'
  const start = useMemo(() => warehouse.nextRack(z0, 1), [warehouse, z0])
  const [f, setF] = useState({ zone: z0, aisle: '1', from: String(start), to: String(start + 9), level: '1', capacity: '100', type: 'STORAGE' as CellType })
  const [tried, setTried] = useState(false)
  const input: CellBatchInput = { zone: f.zone, aisle: n(f.aisle), rackFrom: n(f.from), rackTo: n(f.to), level: n(f.level), capacity: n(f.capacity), type: f.type }
  const plan = planBatch(input, locations)
  const e = (k: string) => (tried ? plan.errors[k] : undefined)
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value })
  const ok = !Object.keys(plan.errors).length
  const range = (ids: string[]) => (ids.length > 2 ? `${ids[0]} … ${ids[ids.length - 1]}` : ids.join(', '))
  return (
    <Modal open onClose={onClose} title="Создать ряд ячеек">
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-3">
          <Input label="Зона" value={f.zone} onChange={set('zone')} error={e('zone')} maxLength={1} />
          <Input label="Проход" inputMode="numeric" value={f.aisle} onChange={set('aisle')} error={e('aisle')} />
          <Input label="Стеллаж с" inputMode="numeric" value={f.from} onChange={set('from')} error={e('rackFrom')} />
          <Input label="по" inputMode="numeric" value={f.to} onChange={set('to')} error={e('rackTo')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Вместимость каждой, шт." inputMode="numeric" value={f.capacity} onChange={set('capacity')} error={e('capacity')} />
          <Input label="Уровень" inputMode="numeric" value={f.level} onChange={set('level')} error={e('level')} />
        </div>
        <TypeSelect value={f.type} onChange={(type) => setF({ ...f, type })} />
        <div className="rounded-xl bg-empty p-3 text-sm">
          {ok ? (
            <>
              <p>Будет создано: <b>{plan.create.length}</b>{plan.create.length > 0 && <> · {range(plan.create)}</>}</p>
              {plan.skipped.length > 0 && <p className="text-muted">Уже существуют, пропущены: {plan.skipped.length} ({range(plan.skipped)})</p>}
            </>
          ) : <p className="text-muted">Заполните параметры ряда</p>}
        </div>
        <Actions onClose={onClose} busy={busy} label={ok ? `Создать (${plan.create.length})` : 'Создать'}
          onSubmit={() => { setTried(true); if (ok && plan.create.length) onSubmit(input) }} />
      </div>
    </Modal>
  )
}

/** Изменение параметров ячейки. Адрес не редактируется: на него ссылаются остатки, задания и журнал */
export function CellEditForm({ cell, used, busy, onSubmit, onClose }: { cell: Location; used: number; busy?: boolean; onSubmit: (p: CellPatch) => void; onClose: () => void }) {
  const [f, setF] = useState({ capacity: String(cell.capacity), level: String(cell.level), type: cell.type })
  const [tried, setTried] = useState(false)
  const patch: CellPatch = { capacity: n(f.capacity), level: n(f.level), type: f.type }
  const errors = checkCellPatch(patch, used)
  const e = (k: string) => (tried ? errors[k] : undefined)
  return (
    <Modal open onClose={onClose} title={`Ячейка ${cell.id}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Вместимость, шт." inputMode="numeric" value={f.capacity} onChange={(ev) => setF({ ...f, capacity: ev.target.value })} error={e('capacity')} />
          <Input label="Уровень" inputMode="numeric" value={f.level} onChange={(ev) => setF({ ...f, level: ev.target.value })} error={e('level')} />
        </div>
        <TypeSelect value={f.type} onChange={(type) => setF({ ...f, type })} />
        <p className="text-sm text-muted">Сейчас в ячейке {used} шт. Адрес {cell.id} изменить нельзя.</p>
        <Actions onClose={onClose} busy={busy} label="Сохранить" onSubmit={() => { setTried(true); if (!Object.keys(errors).length) onSubmit(patch) }} />
      </div>
    </Modal>
  )
}
