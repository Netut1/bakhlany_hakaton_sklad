/**
 * Минимальный генератор QR-кода: режим Byte (UTF-8), коррекция M, версии 1–6 (до 106 байт).
 * Хватает на адрес ячейки («A-1-1»), SKU и EAN-13. Без зависимостей, чистая логика.
 */
const VERSIONS: Record<number, { ec: number; blocks: number; data: number }> = {  // ec — байт коррекции на блок, data — байт данных на блок
  1: { ec: 10, blocks: 1, data: 16 }, 2: { ec: 16, blocks: 1, data: 28 }, 3: { ec: 26, blocks: 1, data: 44 },
  4: { ec: 18, blocks: 2, data: 32 }, 5: { ec: 24, blocks: 2, data: 43 }, 6: { ec: 16, blocks: 4, data: 27 },
}
const ALIGN: Record<number, number> = { 2: 18, 3: 22, 4: 26, 5: 30, 6: 34 }

// ---- арифметика Галуа GF(256), полином 0x11D ----
const EXP = new Array<number>(512), LOG = new Array<number>(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

function rsRemainder(data: number[], degree: number): number[] {
  let gen = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(gen.length + 1).fill(0)
    gen.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]) })
    gen = next
  }
  const rem = new Array<number>(degree).fill(0)
  for (const b of data) {
    const f = b ^ rem.shift()!; rem.push(0)
    for (let i = 0; i < degree; i++) rem[i] ^= mul(gen[i + 1], f)
  }
  return rem
}

const utf8 = (s: string) => [...new TextEncoder().encode(s)]

function encodeData(bytes: number[], version: number): number[] {
  const total = VERSIONS[version].blocks * VERSIONS[version].data
  const bits: number[] = []
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1) }
  put(0b0100, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8))
  put(0, Math.min(4, total * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const out: number[] = []
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let pad = 0xec; out.length < total; pad ^= 0xec ^ 0x11) out.push(pad)
  return out
}

/** Делит данные на блоки, считает коррекцию и перемежает байты */
function interleave(data: number[], version: number): number[] {
  const { ec, blocks, data: per } = VERSIONS[version]
  const d: number[][] = [], e: number[][] = []
  for (let b = 0; b < blocks; b++) { const part = data.slice(b * per, (b + 1) * per); d.push(part); e.push(rsRemainder(part, ec)) }
  const out: number[] = []
  for (let i = 0; i < per; i++) d.forEach((blk) => out.push(blk[i]))
  for (let i = 0; i < ec; i++) e.forEach((blk) => out.push(blk[i]))
  return out
}

type Grid = boolean[][]

function drawFunctionPatterns(size: number, version: number) {
  const m: Grid = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const fn: Grid = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const set = (x: number, y: number, v: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = v; fn[y][x] = true } }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy))
      set(cx + dx, cy + dy, d !== 4 && d !== 2)   // кольца: тёмное ядро 3×3, светлый зазор, тёмная рамка
    }
  }
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4)
  for (let i = 0; i < size; i++) { if (!fn[6][i]) set(i, 6, i % 2 === 0); if (!fn[i][6]) set(6, i, i % 2 === 0) }   // линии синхронизации
  if (ALIGN[version]) {
    const c = ALIGN[version]
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(c + dx, c + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }
  set(8, size - 8, true)   // тёмный модуль
  // резерв под информацию о формате (заполняется позже)
  // (строка/столбец 6 — линия синхронизации, её не трогаем)
  for (let i = 0; i < 9; i++) if (i !== 6) { set(8, i, false); set(i, 8, false) }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false) }
  set(8, size - 8, true)
  return { m, fn }
}

function placeData(m: Grid, fn: Grid, codewords: number[]) {
  const size = m.length, bits: number[] = []
  codewords.forEach((c) => { for (let i = 7; i >= 0; i--) bits.push((c >>> i) & 1) })
  let k = 0, up = true
  for (let x = size - 1; x > 0; x -= 2) {
    if (x === 6) x--
    for (let i = 0; i < size; i++) {
      const y = up ? size - 1 - i : i
      for (const xx of [x, x - 1]) if (!fn[y][xx]) m[y][xx] = k < bits.length ? bits[k++] === 1 : false
    }
    up = !up
  }
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

function drawFormat(m: Grid, mask: number) {
  const size = m.length, data = (0b00 << 3) | mask     // 00 — уровень M
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  const bits = ((data << 10) | rem) ^ 0x5412
  const bit = (i: number) => ((bits >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) m[i][8] = bit(i)
  m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8)
  for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i)
  for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i)
  for (let i = 8; i < 15; i++) m[size - 15 + i][8] = bit(i)
  m[size - 8][8] = true
}

function penalty(m: Grid): number {
  const n = m.length
  let p = 0
  const runs = (line: boolean[]) => {
    let s = 0, run = 1
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++
      else { if (run >= 5) s += run - 2; run = 1 }
    }
    return s
  }
  const pat = [true, false, true, true, true, false, true]
  const finderLike = (line: boolean[]) => {
    let s = 0
    for (let i = 0; i + 7 <= line.length; i++) {
      if (pat.every((v, j) => line[i + j] === v)) {
        const before = [i - 4, i - 3, i - 2, i - 1].every((k) => k < 0 || !line[k]) && i >= 4
        const after = [i + 7, i + 8, i + 9, i + 10].every((k) => k >= line.length || !line[k]) && i + 11 <= line.length
        if (before || after) s += 40
      }
    }
    return s
  }
  for (let y = 0; y < n; y++) { const row = m[y], col = m.map((r) => r[y]); p += runs(row) + runs(col) + finderLike(row) + finderLike(col) }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3
  const dark = m.flat().filter(Boolean).length, k = Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1
  return p + Math.max(0, k) * 10
}

/** Матрица QR: true — тёмный модуль. Бросает ошибку, если текст длиннее 106 байт */
export function qrMatrix(text: string): boolean[][] {
  const bytes = utf8(text)
  const version = [1, 2, 3, 4, 5, 6].find((v) => bytes.length <= VERSIONS[v].blocks * VERSIONS[v].data - 2)
  if (!version) throw new Error('QR: текст слишком длинный (максимум 106 байт)')
  const size = 17 + version * 4
  const codewords = interleave(encodeData(bytes, version), version)
  let best: Grid | null = null, bestP = Infinity
  for (let mask = 0; mask < 8; mask++) {
    const { m, fn } = drawFunctionPatterns(size, version)
    placeData(m, fn, codewords)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[mask](x, y)) m[y][x] = !m[y][x]
    drawFormat(m, mask)
    const p = penalty(m)
    if (p < bestP) { bestP = p; best = m }
  }
  return best!
}

/** SVG-картинка QR с тихой зоной в 4 модуля */
export function qrSvg(text: string, opts: { module?: number } = {}): string {
  const m = qrMatrix(text), scale = opts.module ?? 4, quiet = 4, n = m.length + quiet * 2
  let path = ''
  m.forEach((row, y) => row.forEach((on, x) => { if (on) path += `M${x + quiet} ${y + quiet}h1v1h-1z` }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${n * scale}" height="${n * scale}" shape-rendering="crispEdges" role="img" aria-label="QR-код">` +
    `<rect width="${n}" height="${n}" fill="#fff"/><path fill="#000" d="${path}"/></svg>`
}
