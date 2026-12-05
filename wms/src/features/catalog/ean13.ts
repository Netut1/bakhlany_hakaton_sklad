/** Рисование EAN-13 без библиотек. Чистая логика: возвращает модули (0/1) и SVG-строку. */

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const comp = (s: string) => [...s].map((b) => (b === '1' ? '0' : '1')).join('')
const R = L.map(comp)
const G = R.map((s) => [...s].reverse().join(''))
/** Какие кодировки левой половины (L/G) выбирает первая цифра */
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

/** 95 модулей: охранный 101 · 6 цифр · центральный 01010 · 6 цифр · охранный 101 */
export function ean13Modules(code: string): number[] {
  if (!/^\d{13}$/.test(code)) throw new Error('EAN-13: нужно 13 цифр')
  const d = [...code].map(Number), par = PARITY[d[0]]
  let bits = '101'
  for (let i = 0; i < 6; i++) bits += (par[i] === 'L' ? L : G)[d[i + 1]]
  bits += '01010'
  for (let i = 0; i < 6; i++) bits += R[d[i + 7]]
  bits += '101'
  return [...bits].map(Number)
}

/** SVG-этикетка: штрихи + цифры под ними. Цифры — только из проверенной строки, XSS исключён */
export function ean13Svg(code: string, opts: { module?: number; height?: number } = {}): string {
  const m = opts.module ?? 2, h = opts.height ?? 64
  const bits = ean13Modules(code), quiet = 9 * m
  const w = quiet * 2 + bits.length * m, H = h + 18
  let bars = ''
  for (let i = 0; i < bits.length; ) {
    if (!bits[i]) { i++; continue }
    let j = i; while (j < bits.length && bits[j]) j++
    // охранные и центральные штрихи длиннее остальных, как на настоящих этикетках
    const guard = i < 3 || (i >= 45 && i < 50) || i >= 92
    bars += `<rect x="${quiet + i * m}" y="0" width="${(j - i) * m}" height="${guard ? h + 6 : h}"/>`
    i = j
  }
  const t = (x: number, s: string) => `<text x="${x}" y="${H - 2}" text-anchor="middle">${s}</text>`
  const text = t(quiet - 5 * m, code[0]) + t(quiet + (3 + 21) * m, code.slice(1, 7)) + t(quiet + (50 + 21) * m, code.slice(7))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="EAN-13 ${code}">` +
    `<rect width="${w}" height="${H}" fill="#fff"/><g fill="#000">${bars}</g>` +
    `<g fill="#000" font-family="monospace" font-size="${Math.round(m * 6)}" letter-spacing="${m}">${text}</g></svg>`
}
