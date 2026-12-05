import type { WmsAdapters } from '../../module/ports'
import { createMockData } from './data'

/**
 * Встроенные mock-адаптеры: данные склада в localStorage браузера (общие для всех вкладок/окон этого браузера).
 * Порты requests и importer здесь не подключены — разделы админа «Запросы» и «Загрузка данных» скрыты.
 * Для боевой системы хост передаёт свои реализации портов (FastAPI/PostgreSQL и т.д.).
 */
export function createMockAdapters(): WmsAdapters {
  return { data: createMockData() }
}
