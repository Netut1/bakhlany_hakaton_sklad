import type { FeatureModule } from './contract'
import { catalogModule } from './catalog'
import { stockModule } from './stock'
import { warehouseModule } from './warehouse'

/**
 * РЕЕСТР ФУНКЦИОНАЛЬНЫХ МОДУЛЕЙ. Подключить новый модуль (задания, карта, сканер, голос, журнал…) = добавить его сюда.
 * Порядок не важен: реестр сам упорядочит по `requires`. Подробности — src/features/README.md
 */
export const FEATURES: FeatureModule[] = [warehouseModule, catalogModule, stockModule]

export type { FeatureModule, WmsServices, DataState, GetState } from './contract'
export type * from './ports'
