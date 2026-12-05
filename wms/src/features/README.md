# Функциональные модули: «Управление складом», «Товары», «Остатки»

Три модуля из таблицы плана команды (§1.1) — блок **«Управление складом + товары + остатки»** на схеме. Они стоят
между интерфейсом и таблицами БД (`склад`, товары, остатки) и дают остальным модулям готовый API.

```
src/features/
  contract.ts   FeatureModule, WmsServices, GetState — контракт подключения
  registry.ts   порядок по зависимостям, сборка сервисов, сбор страниц (чистая логика)
  index.ts      FEATURES = [ … ]  ← единственное место регистрации
  ports.ts      WarehousePort · CatalogPort · StockPort
  warehouse/    зоны, проходы, ячейки, вместимость   (страница /warehouse)
  catalog/      каталог, SKU, EAN-13, QR              (страница /products)
  stock/        остатки по адресам и товарам          (страницы /stock, /m/stock)
  __tests__/    npm test
```

## Как модули связаны с существующим кодом
| Что | Как |
|---|---|
| Данные | читают `snapshot()` порта `data` через стор `useWms` — своего хранилища нет, расхождения учёта невозможны |
| Запись | `warehouse` / `catalog` порты (необязательные). Нет порта → страница работает только на просмотр. Остатки пишут **только** подтверждённые операции |
| Роли | редактирование — `admin` (UC9–UC11); оператор и кладовщик читают (UC12–UC16) |
| Меню/маршруты | пути уже были в `config/nav.ts`; добавлен `/warehouse`, админу — склад/товары/остатки |
| Синхронизация | после мутации вызывается `refresh()`; сервер бампит `version` и шлёт WS-уведомление |
| События хосту | `cell.created/updated/deleted`, `product.created/updated/deleted` (`onEvent`) |

## API для будущих модулей — `useServices()` (или `buildServices` вне React)
| Будущий модуль | Что вызывать |
|---|---|
| **Карта** | `warehouse.zones()`, `warehouse.zoneCells(z)`, `stock.cell(id)` (занятость, `fillPct`, содержимое), `stock.lines()` |
| **Сканирование** | `catalog.resolveCode(raw)` → `product` / `cell` / `unknown` (+ подсказка); учитывает «битую» контрольную цифру датасета |
| **Голос** | `stock.describeCell('А-1-1')` → `{found, address, items, total, text}` — текст на экран и для озвучивания; без snapshot — `adapters.stock.cell(id)` |
| **Задания / операции** | `stock.available(productId, loc)` (остаток минус резерв), `warehouse.resolveAddress`, `catalog.search`, `*.deleteBlockers` |
| **Журнал** | события `onEvent`; справочники — `catalog.byId`, `warehouse.cell` |
| **Администрирование** | порты `warehouse` / `catalog`; импорт — существующий `importer` |

### Подключить новый модуль (3 шага)
```tsx
// 1. src/features/voice/index.tsx
export const voiceModule: FeatureModule = {
  id: 'voice', title: 'Голосовой модуль', requires: ['stock'],            // что нужно в createService
  createService: (get, deps) => createVoiceService(deps.stock as StockService),
  pages: { '/m/voice': <VoicePage /> },                                   // путь уже есть в nav.ts
}
// 2. src/features/index.ts: добавить voiceModule в FEATURES
// 3. (по желанию) типизировать: declare module '../contract' { interface WmsServices { voice: VoiceService } }
```
Реестр сам упорядочит модули, а при отсутствии зависимости, цикле или занятом пути упадёт при старте с понятным текстом.

## Правила (одинаковы на клиенте, в mock и на сервере `backend/app/services/rules.py`)
- Адрес = `зона-проход-стеллаж` (`A-1-21`), зона — одна латинская буква, кириллическая «А» приводится к латинской. Адрес не меняется.
- Вместимость ≥ 1 и не меньше текущего остатка. Ячейку/товар нельзя удалить, если есть остаток, задания или записи журнала.
- SKU `SKU-0000`, штрихкод EAN-13: 12 цифр достраиваются, 13 проверяются; пусто → внутренний код (`P0001` → `2000000000015`).
  Неизменённый штрихкод не перепроверяется (в CSV датасета у части товаров контрольная цифра не сходится).
- «В заданиях» = сумма невыполненных заданий из ячейки; «Доступно» = остаток − в заданиях (не меньше 0).

## Проверка
```
npm test                                   # логика, mock-адаптеры, контрольный сценарий 10/0 → 6/4 → 6/1
cd backend && python -m unittest discover -s tests
```
Генераторы EAN-13 и QR сверены с независимыми реализациями (reportlab, OpenCV).
