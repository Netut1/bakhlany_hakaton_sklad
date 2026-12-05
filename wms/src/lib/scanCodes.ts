import type { Location, Product } from '../api/types'

/**
 * Разбор считанных кодов: QR ячейки («A-1-1»), штрихкод EAN-13 товара, SKU.
 * Чистая логика без React — легко тестируется и переиспользуется на стороне хоста.
 */

// В тексте кейса адрес написан кириллицей («А-1-1»), в QR-этикетках — латиницей.
const HOMOGLYPHS: Record<string, string> = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X' }
export const latinize = (s: string) => s.replace(/[АВСЕНКМОРТХ]/g, (c) => HOMOGLYPHS[c])

/** Убирает управляющие символы (CR/LF и GS от ТСД, нулевой ширины) и пробелы по краям */
// eslint-disable-next-line no-control-regex
export const cleanCode = (raw: string) => raw.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '').trim()

export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false
  const d = [...code].map(Number)
  const sum = d.slice(0, 12).reduce((a, n, i) => a + n * (i % 2 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === d[12]
}

export type CodeKind = 'cell' | 'product'
export interface Classified {
  kind: CodeKind
  /** очищенная строка кода */
  code: string
  /** для kind='cell': адрес, если такая ячейка есть на складе; иначе undefined */
  locationId?: string
}

/** QR/текст вида «A-1-1» — адрес ячейки; всё остальное считаем кодом товара (EAN-13 / SKU) */
export function classifyCode(raw: string, locations: Location[]): Classified {
  const code = cleanCode(raw)
  const addr = latinize(code.toUpperCase())
  const loc = locations.find((l) => l.id.toUpperCase() === addr)
  if (loc) return { kind: 'cell', code, locationId: loc.id }
  if (/^[A-Z]-\d+-\d+$/.test(addr)) return { kind: 'cell', code }
  return { kind: 'product', code }
}

/**
 * Приводит код, считанный камерой, к штрихкоду из справочника.
 *
 * ВАЖНО: в датасете хакатона у 80 из 100 товаров поле barcode (CSV) не проходит проверку
 * контрольной цифры EAN-13, а на PDF-этикетках напечатан штрих с ПРАВИЛЬНОЙ контрольной цифрой
 * (первые 12 цифр совпадают, последняя отличается). Камера вернёт «правильный» код, которого нет
 * в справочнике. Поэтому: сначала точное совпадение, затем — совпадение по первым 12 цифрам, но
 * только если считанный код сам валиден (ручной ввод с опечаткой в последней цифре не пройдёт).
 */
export function canonicalProductCode(raw: string, products: Product[]): string {
  const code = cleanCode(raw)
  if (!/^\d{13}$/.test(code)) return code
  if (products.some((p) => p.barcode === code)) return code
  if (!isValidEan13(code)) return code
  const hit = products.find((p) => p.barcode.slice(0, 12) === code.slice(0, 12))
  return hit ? hit.barcode : code
}

/** Подсказка к ошибке «код не найден» (для отображения; текст ошибки порта не меняем) */
export function scanHint(raw: string): string {
  const code = cleanCode(raw)
  if (/^\d{13}$/.test(code) && !isValidEan13(code)) return ' · контрольная цифра EAN-13 не сходится, возможна ошибка считывания'
  if (/^\d+$/.test(code) && code.length !== 13) return ' · EAN-13 состоит из 13 цифр'
  return ''
}
