import type { FeatureModule } from '../contract'
import CatalogPage from './CatalogPage'
import { createCatalogService } from './service'

/** Модуль «Товары»: каталог, SKU, штрихкоды и QR-коды */
export const catalogModule: FeatureModule = {
  id: 'catalog', title: 'Товары',
  createService: (get) => createCatalogService(get),
  pages: { '/products': <CatalogPage /> },
}
