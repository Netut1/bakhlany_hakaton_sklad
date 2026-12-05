import type { FeatureModule } from '../contract'
import WarehousePage from './WarehousePage'
import { createWarehouseService } from './service'

/** Модуль «Управление складом»: зоны, проходы, ячейки и их вместимость */
export const warehouseModule: FeatureModule = {
  id: 'warehouse', title: 'Управление складом',
  createService: (get) => createWarehouseService(get),
  pages: { '/warehouse': <WarehousePage /> },
}
