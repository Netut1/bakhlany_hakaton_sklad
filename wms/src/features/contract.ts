import type { ReactElement } from 'react'
import type { Snapshot } from '../api/types'
import type { WarehouseService } from './warehouse/service'
import type { CatalogService } from './catalog/service'
import type { StockService } from './stock/service'

/** Данные, из которых считаются все сервисы модулей. Совпадают с частью Snapshot порта data */
export type DataState = Pick<Snapshot, 'products' | 'locations' | 'stock' | 'tasks' | 'operations'>
/** Сервисы читают состояние ЛЕНИВО, в момент вызова: один раз полученный сервис всегда видит свежие данные */
export type GetState = () => DataState

/**
 * Карта сервисов, доступных любому модулю через useServices().
 * Новый модуль добавляет свой ключ объявлением в своём файле:
 *   declare module '../contract' { interface WmsServices { voice: VoiceService } }
 */
export interface WmsServices {
  warehouse: WarehouseService
  catalog: CatalogService
  stock: StockService
}

/**
 * Функциональный модуль WMS — единица подключения.
 * Модуль регистрируется ОДНОЙ строкой в src/features/index.ts; всё остальное (страницы, сервис,
 * зависимости) описывается здесь.
 */
export interface FeatureModule {
  id: string
  title: string
  /** id модулей, чьи сервисы нужны в createService. Реестр создаёт их раньше и проверяет наличие.
   *  Страницы обращаются к сервисам лениво (useServices), поэтому на порядок не влияют */
  requires?: readonly string[]
  /** Фабрика сервиса: чистая логика без React, доступная другим модулям (карта, голос, сканер, задания…) */
  createService?: (get: GetState, deps: Readonly<Record<string, unknown>>) => unknown
  /** Страницы: путь → элемент. Путь должен быть в config/nav.ts для роли, которой он доступен */
  pages?: Record<string, ReactElement>
}
