import type { Location } from '../../api/types'
import { latinize } from '../../lib/scanCodes'
import type { GetState } from '../contract'
import { naturalCompare, pct } from '../format'
import { cellDeleteBlockers, normalizeZone } from './rules'

export interface ZoneSummary {
  zone: string; cells: number; aisles: number[]
  capacity: number; used: number; fillPct: number
  /** ячеек с товаром */
  occupied: number
}

/** Порядок обхода: зона → проход → стеллаж → уровень */
export const compareLocations = (a: Location, b: Location) =>
  a.zone.localeCompare(b.zone) || a.aisle - b.aisle || a.rack - b.rack || a.level - b.level || naturalCompare(a.id, b.id)

/**
 * Сервис «Управление складом»: структура склада (зоны, проходы, ячейки, вместимость).
 * Публичный API для других модулей: карта берёт зоны и ячейки, голос и сканер — resolveAddress.
 */
export function createWarehouseService(get: GetState) {
  const usedMap = () => {
    const m = new Map<string, number>()
    for (const r of get().stock) if (r.qty > 0) m.set(r.locationId, (m.get(r.locationId) ?? 0) + r.qty)
    return m
  }

  /** Приводит текст пользователя / распознанной речи к адресу: «а 1 1», «A–1–1», «а-1-1» → «A-1-1» */
  const parseAddress = (raw: string): string | null => {
    const t = latinize(String(raw ?? '').trim().toUpperCase()).replace(/[\s.,–—−_/\\]+/g, '-').replace(/-+/g, '-')
    return /^[A-Z]-\d+-\d+$/.test(t) ? t : null
  }

  return {
    /** Все ячейки в порядке обхода */
    cells(): Location[] { return [...get().locations].sort(compareLocations) },
    cell(id: string): Location | undefined { return get().locations.find((l) => l.id === id) },
    zoneCells(zone: string): Location[] { return this.cells().filter((l) => l.zone === zone) },
    parseAddress,
    /** Ячейка по произвольно записанному адресу; undefined — адрес записан верно, но такой ячейки нет или запись не адрес */
    resolveAddress(raw: string): Location | undefined {
      const a = parseAddress(raw)
      return a ? get().locations.find((l) => l.id === a) : undefined
    },
    zones(): ZoneSummary[] {
      const used = usedMap(), by = new Map<string, ZoneSummary>()
      for (const l of this.cells()) {
        const z = by.get(l.zone) ?? { zone: l.zone, cells: 0, aisles: [], capacity: 0, used: 0, fillPct: 0, occupied: 0 }
        const u = used.get(l.id) ?? 0
        z.cells++; z.capacity += l.capacity; z.used += u
        if (u > 0) z.occupied++
        if (!z.aisles.includes(l.aisle)) z.aisles.push(l.aisle)
        by.set(l.zone, z)
      }
      return [...by.values()].map((z) => ({ ...z, fillPct: pct(z.used, z.capacity) })).sort((a, b) => a.zone.localeCompare(b.zone))
    },
    /** Итоги по складу целиком */
    totals() {
      const zs = this.zones()
      const capacity = zs.reduce((a, z) => a + z.capacity, 0), used = zs.reduce((a, z) => a + z.used, 0)
      return { zones: zs.length, cells: zs.reduce((a, z) => a + z.cells, 0), occupied: zs.reduce((a, z) => a + z.occupied, 0), capacity, used, fillPct: pct(used, capacity) }
    },
    /** Следующий свободный номер стеллажа в проходе — подсказка для формы «Добавить ячейку» */
    nextRack(zone: string, aisle: number): number {
      const z = normalizeZone(zone)
      return get().locations.filter((l) => l.zone === z && l.aisle === aisle).reduce((m, l) => Math.max(m, l.rack), 0) + 1
    },
    /** Пусто — ячейку можно удалить; иначе список причин */
    deleteBlockers(id: string): string[] { return cellDeleteBlockers(id, get()) },
  }
}
export type WarehouseService = ReturnType<typeof createWarehouseService>
