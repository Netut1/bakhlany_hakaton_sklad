import { useMemo, useState, type DragEvent } from 'react'
import { CheckCircle2, Download, UploadCloud, XCircle } from 'lucide-react'
import { Button, Card, Segmented, Table, cx, type Col } from '../../components/ui'
import { useWms } from '../../store/wms'
import { parseCsv } from '../../lib/csv'
import { TYPES, validate, type DataType, type RowError } from '../../lib/validate'

const save = (name: string, csv: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click()
}
const Step = ({ n, title, active }: { n: number; title: string; active?: boolean }) => (
  <div className="flex items-center gap-2 text-lg font-bold"><span className={cx('grid h-7 w-7 place-items-center rounded-full text-sm text-white', active ? 'bg-primary' : 'bg-muted')}>{n}</span>{title}</div>
)

export default function Upload() {
  const { products, locations } = useWms()
  const [type, setType] = useState<DataType>('products')
  const [file, setFile] = useState<{ name: string; text: string } | null>(null)
  const [drag, setDrag] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  const parsed = useMemo(() => {
    if (!file) return null
    if (!/\.csv$/i.test(file.name)) return { header: [], rows: [], fileErrors: ['Поддерживаются только файлы CSV'], errors: [] as RowError[] }
    const { header, rows } = parseCsv(file.text)
    const v = validate(type, header, rows, { products: new Set(products.map((p) => p.id)), locations: new Set(locations.map((l) => l.id)) })
    return { header, rows, ...v }
  }, [file, type, products, locations])

  const take = async (f?: File) => { if (f) { setFile({ name: f.name, text: await f.text() }); setDone(null) } }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]) }
  const bad = !!parsed && (parsed.fileErrors.length > 0 || parsed.errors.length > 0)
  const t = TYPES[type]

  const prevCols: Col<string[]>[] = (parsed?.header ?? []).map((h, i) => ({ key: h + i, title: h, render: (r) => r[i] }))
  const errCols: Col<RowError>[] = [{ key: 'row', title: 'Строка', className: 'w-20 font-semibold' }, { key: 'field', title: 'Поле' }, { key: 'msg', title: 'Ошибка', className: 'text-danger' }]

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Загрузка данных</h1>

      <Card><div className="space-y-3">
        <Step n={1} title="Тип данных" active />
        <Segmented value={type} onChange={(v) => { setType(v); setDone(null) }} options={(Object.keys(TYPES) as DataType[]).map((v) => ({ v, l: TYPES[v].label }))} />
        <p className="text-sm text-muted">Колонки CSV: <code>{t.cols.join(', ')}</code></p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => save(`${type}_template.csv`, t.sample)}><Download size={16} /> Скачать шаблон</Button>
          <Button variant="ghost" onClick={() => save(`${type}_with_errors.csv`, t.bad)}><Download size={16} /> Пример с ошибками</Button>
        </div>
      </div></Card>

      <Card><div className="space-y-3">
        <Step n={2} title="Файл" active />
        <label onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
          className={cx('flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition-colors', drag ? 'border-primary bg-accent' : 'border-line hover:bg-empty')}>
          <UploadCloud size={36} className="text-primary" />
          <span className="font-semibold">{file ? file.name : 'Перетащите CSV-файл сюда или нажмите, чтобы выбрать'}</span>
          <span className="text-sm text-muted">Формат: CSV (разделитель «,» или «;»)</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div></Card>

      <Card><div className="space-y-4">
        <Step n={3} title="Проверка файла" active={!!file} />
        {!parsed && <p className="text-muted">Выберите файл, и здесь появятся предпросмотр и результат проверки.</p>}
        {parsed && (
          <>
            <div className={cx('flex items-center gap-3 rounded-xl p-3 font-semibold', bad ? 'bg-danger-bg text-danger' : 'bg-accent text-on-accent')}>
              {bad ? <XCircle size={22} /> : <CheckCircle2 size={22} />}
              {parsed.fileErrors.length ? parsed.fileErrors.join('; ')
                : bad ? `Найдено ошибок: ${parsed.errors.length}. Исправьте файл и загрузите снова`
                : `Ошибок нет. Строк к импорту: ${parsed.rows.length}`}
            </div>
            {parsed.header.length > 0 && !parsed.fileErrors.length && (
              <div><div className="mb-1 text-sm font-medium text-muted">Предпросмотр (первые 5 строк из {parsed.rows.length})</div><Table cols={prevCols} rows={parsed.rows.slice(0, 5)} /></div>
            )}
            {parsed.errors.length > 0 && (
              <div><div className="mb-1 text-sm font-medium text-muted">Ошибки по строкам</div>
                <div className="max-h-64 overflow-y-auto rounded-xl border border-line"><Table cols={errCols} rows={parsed.errors.slice(0, 100)} /></div>
                {parsed.errors.length > 100 && <p className="mt-1 text-xs text-muted">Показаны первые 100 из {parsed.errors.length}</p>}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => { setFile(null); setDone(null) }}>Выбрать другой файл</Button>
              <Button onClick={() => setDone(parsed.rows.length)} disabled={bad || done !== null}>Импортировать</Button>
            </div>
          </>
        )}
        {done !== null && (
          <div className="flex items-center gap-3 rounded-xl border border-ok bg-accent p-4 font-semibold text-on-accent">
            <CheckCircle2 size={26} /> Импорт завершён: загружено строк — {done}, раздел «{t.label}». Пропущено: 0.
          </div>
        )}
      </div></Card>
    </div>
  )
}
