import type { ReactElement } from 'react'
import type { FeatureModule, GetState, WmsServices } from './contract'

/** Реестр модулей: порядок по зависимостям, сборка сервисов, сбор страниц. Чистая логика, без React */

/** Топологическая сортировка по `requires`. Ошибка конфигурации (дубль, нет зависимости, цикл) — исключение при старте, а не тихий сбой */
export function orderModules(mods: readonly FeatureModule[]): FeatureModule[] {
  const byId = new Map<string, FeatureModule>()
  for (const m of mods) {
    if (byId.has(m.id)) throw new Error(`Модуль «${m.id}» зарегистрирован дважды`)
    byId.set(m.id, m)
  }
  const out: FeatureModule[] = [], state = new Map<string, 'visiting' | 'done'>()
  const visit = (m: FeatureModule, path: string[]) => {
    const st = state.get(m.id)
    if (st === 'done') return
    if (st === 'visiting') throw new Error(`Циклическая зависимость модулей: ${[...path, m.id].join(' → ')}`)
    state.set(m.id, 'visiting')
    for (const dep of m.requires ?? []) {
      const d = byId.get(dep)
      if (!d) throw new Error(`Модуль «${m.id}» требует «${dep}», но он не подключён`)
      visit(d, [...path, m.id])
    }
    state.set(m.id, 'done'); out.push(m)
  }
  mods.forEach((m) => visit(m, []))
  return out
}

/** Создаёт сервисы всех модулей в порядке зависимостей; каждый получает уже созданные */
export function buildServices(mods: readonly FeatureModule[], get: GetState): WmsServices {
  const services: Record<string, unknown> = {}
  for (const m of orderModules(mods)) if (m.createService) services[m.id] = m.createService(get, services)
  return services as unknown as WmsServices
}

/** Страницы всех модулей одним словарём «путь → элемент». Два модуля на один путь — ошибка */
export function featurePages(mods: readonly FeatureModule[]): Record<string, ReactElement> {
  const out: Record<string, ReactElement> = {}, owner: Record<string, string> = {}
  for (const m of mods) {
    for (const [path, el] of Object.entries(m.pages ?? {})) {
      if (owner[path]) throw new Error(`Путь ${path} занят модулем «${owner[path]}», повторно его запросил «${m.id}»`)
      owner[path] = m.id; out[path] = el
    }
  }
  return out
}
