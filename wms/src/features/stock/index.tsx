import type { FeatureModule } from '../contract'
import type { WarehouseService } from '../warehouse/service'
import MobileStockPage from './MobileStockPage'
import StockPage from './StockPage'
import { createStockService } from './service'

/** Модуль «Остатки»: текущее количество товаров по адресам (только чтение; пишут подтверждённые операции) */
export const stockModule: FeatureModule = {
  id: 'stock', title: 'Остатки', requires: ['warehouse'],
  createService: (get, deps) => createStockService(get, { warehouse: deps.warehouse as WarehouseService }),
  pages: { '/stock': <StockPage />, '/m/stock': <MobileStockPage /> },
}
