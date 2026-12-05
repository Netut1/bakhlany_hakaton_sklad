import { latinize } from '../../lib/scanCodes'
import type { Location } from '../../api/types'
import type { DataState } from '../contract'
import type { CellBatchInput, CellInput, CellPatch, CellType } from '../ports'

/**
 * Правила ячеек. Единственный источник истины на клиенте: их используют и формы (мгновенная подсказка),
 * и mock-адаптер. Сервер повторяет те же правила в backend/app/services/rules.py и остаётся главным.
 */
export type FieldErrors = Record<string, string>

export const LIMITS = { aisle: 99, rack: 999, level: 20, capacity: 1_000_000, batch: 100 } as const
export const CELL_TYPES: readonly CellType[] = ['PICK_FACE', 'STORAGE']
export const CELL_TYPE_LABEL: Record<CellType, string> = { PICK_FACE: 'Зона отбора', STORAGE: 'Хранение' }

/** «а», « B » → «A», «B»: кириллическая А из текста кейса приводится к латинице */
export const normalizeZone = (raw: string) => latinize(String(raw ?? '').trim().toUpperCase())
/** Адрес = зона-проход-стеллаж. Уровень в адрес не входит (формат кейса: A-1-1) */
export const cellId = (zone: string, aisle: number, rack: number) => `${zone}-${aisle}-${rack}`

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi
const intMsg = (name: string, lo: number, hi: number) => `${name}: целое число от ${lo} до ${hi}`

export interface NormalizedCell { id: string; zone: string; aisle: number; rack: number; level: number; capacity: number; type: CellType }

/** Общая проверка полей, не зависящая от существующих ячеек */
function checkFields(i: { zone: string; aisle: number; level?: number; capacity: number; type: CellType }): { errors: FieldErrors; zone: string; level: number } {
  const errors: FieldErrors = {}
  const zone = normalizeZone(i.zone), level = i.level ?? 1
  if (!/^[A-Z]$/.test(zone)) errors.zone = 'Зона: одна латинская буква A–Z'
  if (!isInt(i.aisle, 1, LIMITS.aisle)) errors.aisle = intMsg('Проход', 1, LIMITS.aisle)
  if (!isInt(level, 1, LIMITS.level)) errors.level = intMsg('Уровень', 1, LIMITS.level)
  if (!isInt(i.capacity, 1, LIMITS.capacity)) errors.capacity = intMsg('Вместимость', 1, LIMITS.capacity)
  if (!CELL_TYPES.includes(i.type)) errors.type = 'Тип: зона отбора или хранение'
  return { errors, zone, level }
}

export function checkCell(i: CellInput, existing: readonly Pick<Location, 'id'>[]): { errors: FieldErrors; value?: NormalizedCell } {
  const { errors, zone, level } = checkFields(i)
  if (!isInt(i.rack, 1, LIMITS.rack)) errors.rack = intMsg('Стеллаж', 1, LIMITS.rack)
  if (Object.keys(errors).length) return { errors }
  const id = cellId(zone, i.aisle, i.rack)
  if (existing.some((l) => l.id === id)) return { errors: { rack: `Ячейка ${id} уже существует` } }
  return { errors, value: { id, zone, aisle: i.aisle, rack: i.rack, level, capacity: i.capacity, type: i.type } }
}

/** `used` — сколько единиц сейчас лежит в ячейке: вместимость не может стать меньше */
export function checkCellPatch(p: CellPatch, used: number): FieldErrors {
  const errors: FieldErrors = {}
  if (p.capacity !== undefined) {
    if (!isInt(p.capacity, 1, LIMITS.capacity)) errors.capacity = intMsg('Вместимость', 1, LIMITS.capacity)
    else if (p.capacity < used) errors.capacity = `Вместимость не может быть меньше текущего остатка (${used} шт.)`
  }
  if (p.type !== undefined && !CELL_TYPES.includes(p.type)) errors.type = 'Тип: зона отбора или хранение'
  if (p.level !== undefined && !isInt(p.level, 1, LIMITS.level)) errors.level = intMsg('Уровень', 1, LIMITS.level)
  return errors
}

export interface BatchPlan { errors: FieldErrors; zone?: string; level?: number; create: string[]; skipped: string[] }

/** Какие ячейки создаст пакет, а какие уже есть (их пропускаем, ничего не перезаписываем) */
export function planBatch(i: CellBatchInput, existing: readonly Pick<Location, 'id'>[]): BatchPlan {
  const { errors, zone, level } = checkFields(i)
  if (!isInt(i.rackFrom, 1, LIMITS.rack)) errors.rackFrom = intMsg('Стеллаж «с»', 1, LIMITS.rack)
  if (!isInt(i.rackTo, 1, LIMITS.rack)) errors.rackTo = intMsg('Стеллаж «по»', 1, LIMITS.rack)
  if (!errors.rackFrom && !errors.rackTo) {
    if (i.rackTo < i.rackFrom) errors.rackTo = 'Конец диапазона меньше начала'
    else if (i.rackTo - i.rackFrom + 1 > LIMITS.batch) errors.rackTo = `За раз не больше ${LIMITS.batch} ячеек`
  }
  if (Object.keys(errors).length) return { errors, create: [], skipped: [] }
  const have = new Set(existing.map((l) => l.id)), create: string[] = [], skipped: string[] = []
  for (let r = i.rackFrom; r <= i.rackTo; r++) { const id = cellId(zone, i.aisle, r); (have.has(id) ? skipped : create).push(id) }
  return { errors, zone, level, create, skipped }
}

/** Причины, по которым ячейку нельзя удалить (пусто — можно). Иначе поломаются остатки, задания и журнал */
export function cellDeleteBlockers(id: string, s: Pick<DataState, 'stock' | 'tasks' | 'operations'>): string[] {
  const out: string[] = []
  const qty = s.stock.filter((r) => r.locationId === id).reduce((a, r) => a + r.qty, 0)
  if (qty > 0) out.push(`В ячейке есть товар: ${qty} шт.`)
  const tasks = s.tasks.filter((t) => t.source === id || t.target === id).length
  if (tasks) out.push(`Ячейка указана в заданиях: ${tasks}`)
  const ops = s.operations.filter((o) => o.source === id || o.target === id).length
  if (ops) out.push(`Ячейка есть в журнале операций: ${ops}`)
  return out
}
