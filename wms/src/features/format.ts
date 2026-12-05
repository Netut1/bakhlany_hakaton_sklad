/** Русские числительные: plural(5, ['ячейка', 'ячейки', 'ячеек']) → «ячеек» */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const a = Math.abs(n) % 100, b = a % 10
  if (a > 10 && a < 20) return forms[2]
  if (b > 1 && b < 5) return forms[1]
  return b === 1 ? forms[0] : forms[2]
}
export const withUnit = (n: number, forms: readonly [string, string, string]) => `${n} ${plural(n, forms)}`
export const pct = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0)

/** Естественная сортировка адресов: A-1-2 раньше A-1-10 */
export const naturalCompare = (a: string, b: string) => a.localeCompare(b, 'ru', { numeric: true })
