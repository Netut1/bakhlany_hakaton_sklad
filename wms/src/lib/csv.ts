/** Минимальный CSV-парсер: BOM, кавычки, разделитель «,» или «;» */
export function parseCsv(text: string): { header: string[]; rows: string[][] } {
  const t = text.replace(/^\uFEFF/, '')
  const first = t.split(/\r?\n/, 1)[0]
  const d = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ','
  const out: string[][] = []
  let row: string[] = [], cell = '', q = false
  const endRow = () => { row.push(cell); cell = ''; if (row.some((x) => x.trim() !== '')) out.push(row); row = [] }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === d) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; endRow() }
    else cell += c
  }
  endRow()
  const [header = [], ...rows] = out
  return { header: header.map((h) => h.trim()), rows }
}
