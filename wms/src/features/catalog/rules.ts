import type { Product } from '../../api/types'
import { isValidEan13 } from '../../lib/scanCodes'
import type { DataState } from '../contract'
import type { ProductInput } from '../ports'
import type { FieldErrors } from '../warehouse/rules'

/**
 * Правила каталога. Форматы совпадают с проверкой импорта (lib/validate.ts) и датасета хакатона:
 * product_id P0000, SKU-0000, EAN-13.
 */
export const UNITS = ['шт.', 'упак.', 'бут.', 'кг', 'л', 'м', 'пара'] as const
export const SKU_RE = /^SKU-\d{4}$/
export const LIMITS = { name: 128, category: 64, unit: 16 } as const

export function ean13CheckDigit(first12: string): string {
  const d = [...first12].map(Number)
  const sum = d.reduce((a, n, i) => a + n * (i % 2 ? 3 : 1), 0)
  return String((10 - (sum % 10)) % 10)
}
/** 12 цифр → EAN-13 с верной контрольной цифрой; 13 цифр → контрольная цифра пересчитывается (как при импорте на сервере) */
export const canonicalEan13 = (digits: string) => digits.slice(0, 12) + ean13CheckDigit(digits.slice(0, 12))

const num = (id: string) => Number(id.slice(1))
/** Следующий свободный product_id: P0101 после P0100 */
export function nextProductId(products: readonly Pick<Product, 'id'>[]): string {
  const max = products.reduce((m, p) => (/^P\d{4}$/.test(p.id) ? Math.max(m, num(p.id)) : m), 0)
  return `P${String(max + 1).padStart(4, '0')}`
}
/** Внутренний штрихкод: «2» + номер товара из 11 цифр + контрольная — тот же формат, что в датасете (P0001 → 2000000000015) */
export const autoBarcode = (productId: string) => canonicalEan13('2' + String(num(productId)).padStart(11, '0'))
export const autoSku = (productId: string) => `SKU-${productId.slice(1)}`

export interface NormalizedProduct { sku: string; name: string; category: string; unit: string; barcode: string }

/**
 * Проверка и нормализация карточки товара.
 * `editing` — редактируемый товар: сам с собой не конфликтует, а неизменённый штрихкод не перепроверяется
 * (в датасете у части товаров контрольная цифра не сходится — их можно править, не трогая штрихкод).
 */
export function checkProduct(i: ProductInput, existing: readonly Product[], editing?: Product, newId?: string): { errors: FieldErrors; value?: NormalizedProduct } {
  const errors: FieldErrors = {}
  const others = existing.filter((p) => p.id !== editing?.id)
  const sku = String(i.sku ?? '').trim().toUpperCase()
  const name = String(i.name ?? '').trim().replace(/\s+/g, ' ')
  const category = String(i.category ?? '').trim()
  const unit = String(i.unit ?? '').trim()

  if (!SKU_RE.test(sku)) errors.sku = 'SKU в формате SKU-0000'
  else if (others.some((p) => p.sku.toUpperCase() === sku)) errors.sku = `SKU ${sku} уже занят`
  if (!name) errors.name = 'Укажите наименование'
  else if (name.length > LIMITS.name) errors.name = `Не длиннее ${LIMITS.name} символов`
  if (!category) errors.category = 'Укажите категорию'
  else if (category.length > LIMITS.category) errors.category = `Не длиннее ${LIMITS.category} символов`
  if (!unit) errors.unit = 'Укажите единицу измерения'
  else if (unit.length > LIMITS.unit) errors.unit = `Не длиннее ${LIMITS.unit} символов`

  let barcode = String(i.barcode ?? '').replace(/\s+/g, '')
  if (!barcode) {
    if (editing) barcode = editing.barcode
    else if (newId) barcode = autoBarcode(newId)
    else errors.barcode = 'Укажите штрихкод'
  } else if (editing && barcode === editing.barcode) {
    // не менялся — оставляем как есть
  } else if (!/^\d+$/.test(barcode) || ![12, 13].includes(barcode.length)) {
    errors.barcode = 'Штрихкод: 12 цифр (контрольная добавится сама) или 13 цифр'
  } else if (barcode.length === 12) {
    barcode = canonicalEan13(barcode)
  } else if (!isValidEan13(barcode)) {
    errors.barcode = `Неверная контрольная цифра: для этого кода должна быть ${ean13CheckDigit(barcode.slice(0, 12))}`
  }
  if (!errors.barcode && barcode && others.some((p) => p.barcode === barcode)) errors.barcode = `Штрихкод ${barcode} уже у другого товара`

  return Object.keys(errors).length ? { errors } : { errors, value: { sku, name, category, unit, barcode } }
}

/** Причины, по которым товар нельзя удалить (пусто — можно) */
export function productDeleteBlockers(id: string, s: Pick<DataState, 'stock' | 'tasks' | 'operations'>): string[] {
  const out: string[] = []
  const qty = s.stock.filter((r) => r.productId === id).reduce((a, r) => a + r.qty, 0)
  if (qty > 0) out.push(`Товар есть на складе: ${qty} шт.`)
  const tasks = s.tasks.filter((t) => t.productId === id).length
  if (tasks) out.push(`Товар указан в заданиях: ${tasks}`)
  const ops = s.operations.filter((o) => o.productId === id).length
  if (ops) out.push(`Товар есть в журнале операций: ${ops}`)
  return out
}
