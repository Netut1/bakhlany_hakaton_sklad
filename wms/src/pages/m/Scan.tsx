import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, CameraOff, CheckCircle2, Keyboard, MapPin, Package, ScanLine, XCircle } from 'lucide-react'
import { Button, Input } from '../../components/ui'
import { Chip, MCard, Stepper } from '../../components/mobile'
import { CameraScanner } from '../../components/CameraScanner'
import { useAdapters, useAuth, useEmit, useScan, useToast, useWms } from '../../module/hooks'
import { byId, cellItems, fmtTime } from '../../api/selectors'
import { TASK_LABEL, endpoints, type Product } from '../../api/types'
import { canonicalProductCode, classifyCode, scanHint } from '../../lib/scanCodes'

interface Entry { id: number; code: string; kind: 'product' | 'cell'; ok: boolean; title: string; message: string; time: string }

function feedback(ok: boolean) {
  try { navigator.vibrate?.(ok ? 40 : [80, 40, 80]) } catch { /* нет вибрации */ }
  try {
    const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain()
    o.frequency.value = ok ? 880 : 220; g.gain.value = 0.08
    o.connect(g); g.connect(ac.destination); o.start()
    setTimeout(() => { o.stop(); void ac.close() }, ok ? 90 : 220)
  } catch { /* звук недоступен до первого жеста пользователя */ }
}

/**
 * Экран сканирования кладовщика (/m/scan).
 *  • без параметров — справочный режим: считал товар → где лежит; считал QR ячейки → что в ней;
 *  • /m/scan?task=ID — режим задания: сверка товара, QR-адрес ячейки, факт. количество, подтверждение.
 * Источники кода: камера (EAN-13 / QR), ТСД через порт scanner, ручной ввод и эмуляция для демо.
 */
export default function Scan() {
  const [sp] = useSearchParams()
  const taskId = Number(sp.get('task')) || null
  const nav = useNavigate()
  const adapters = useAdapters()
  const emit = useEmit()
  const push = useToast((s) => s.push)
  const { user } = useAuth()
  const patchScan = useScan((s) => s.patch)
  const resetScan = useScan((s) => s.reset)
  const { tasks, products, locations, stock, startTask, confirmTask } = useWms()

  const task = taskId ? tasks.find((t) => t.id === taskId) : undefined
  const pm = useMemo(() => byId(products), [products])
  const expected = task ? pm.get(task.productId) : undefined
  const expectedCell = task ? (task.type === 'placement' ? task.target : task.source) : null
  const cellLabel = task?.type === 'placement' ? 'Ячейка назначения' : 'Ячейка-источник'

  const [cameraOn, setCameraOn] = useState(false)
  const [manual, setManual] = useState('')
  const [productOk, setProductOk] = useState<{ product: Product; code: string } | null>(null)
  const [cell, setCell] = useState<{ id?: string; ok: boolean; message: string } | null>(null)
  const [last, setLast] = useState<Entry | null>(null)
  const [history, setHistory] = useState<Entry[]>([])
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const cool = useRef({ code: '', at: 0 })
  const seq = useRef(0)

  // смена задания — чистое состояние сканирования
  useEffect(() => { setProductOk(null); setCell(null); setLast(null); setErr(''); resetScan() }, [taskId, resetScan])
  useEffect(() => { if (task) setQty(task.qty) }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (task && (task.status === 'waiting' || task.status === 'planned')) void startTask(task.id) }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handle = useCallback(async (raw: string) => {
    const c = classifyCode(raw, locations)
    if (!c.code) return
    const now = Date.now()
    if (cool.current.code === c.code && now - cool.current.at < 2000) return   // камера видит один и тот же код много кадров подряд
    cool.current = { code: c.code, at: now }

    const done = (e: Omit<Entry, 'id' | 'time'>, status: 'ok' | 'mismatch' | 'unknown') => {
      const entry: Entry = { ...e, id: ++seq.current, time: new Date().toISOString() }
      setLast(entry); setHistory((h) => [entry, ...h].slice(0, 8)); feedback(e.ok)
      patchScan({ taskId: task?.id ?? null, code: e.code, status, message: e.message })
      emit({ type: 'scan', code: e.code, ok: e.ok, taskId: task?.id, error: e.ok ? undefined : e.message })
    }

    // ---- QR ячейки ----
    if (c.kind === 'cell') {
      if (!c.locationId) {
        setCell({ ok: false, message: `Ячейка ${c.code} не найдена на складе` })
        return done({ code: c.code, kind: 'cell', ok: false, title: 'Неизвестная ячейка', message: `Ячейка ${c.code} не найдена на складе` }, 'unknown')
      }
      if (expectedCell && c.locationId !== expectedCell) {
        const m = `Не та ячейка: нужна ${expectedCell}, считана ${c.locationId}`
        setCell({ id: c.locationId, ok: false, message: m })
        return done({ code: c.code, kind: 'cell', ok: false, title: 'Неверный адрес', message: m }, 'mismatch')
      }
      const m = task ? 'Адрес подтверждён' : 'Ячейка найдена'
      setCell({ id: c.locationId, ok: true, message: m })
      return done({ code: c.code, kind: 'cell', ok: true, title: `Ячейка ${c.locationId}`, message: m }, 'ok')
    }

    // ---- код товара: проверка выполняется на стороне порта данных ----
    const code = canonicalProductCode(c.code, products)
    const r = await adapters.data.scan(code, task?.productId)
    if (r.ok) {
      setProductOk({ product: r.product, code })
      return done({ code: c.code, kind: 'product', ok: true, title: r.product.name, message: task ? 'Товар совпадает с заданием' : `Найден товар ${r.product.sku}` }, 'ok')
    }
    setProductOk(null)
    const m = r.kind === 'mismatch'
      ? `Другой товар: ${r.product?.sku ?? ''} ${r.product?.name ?? ''}. В задании: ${expected?.sku ?? ''} ${expected?.name ?? ''}`.replace(/\s+/g, ' ').trim()
      : `${r.error}${scanHint(c.code)}`
    return done({ code: c.code, kind: 'product', ok: false, title: r.kind === 'mismatch' ? 'Не тот товар' : 'Код не найден', message: m }, r.kind)
  }, [locations, products, adapters.data, task, expected, expectedCell, emit, patchScan])

  const runTerminal = async () => {
    try { await handle(await adapters.scanner!.scan()) } catch { push('Сканер не вернул код', 'err') }
  }
  const submitManual = () => { const v = manual; setManual(''); if (v.trim()) void handle(v) }

  const canConfirm = !!task && task.status !== 'done' && !!productOk && cell?.ok !== false && !busy
  const confirm = async () => {
    if (!task || !productOk) return
    setBusy(true); setErr('')
    const r = await confirmTask(task.id, { qty, code: productOk.code, operator: user.login })
    setBusy(false)
    if (!r.ok) { setErr(r.error); push(r.error, 'err'); return }
    push(r.duplicate ? 'Задание уже выполнено — остатки не изменены' : 'Операция подтверждена', r.duplicate ? 'info' : 'ok')
    nav(`/m/tasks/${task.id}/result`)
  }

  // ---- кнопки эмуляции (демо без камеры) ----
  const base = expected ?? products[0]
  const wrong = products.find((p) => p.id !== base?.id)
  const otherCell = locations.find((l) => l.id !== expectedCell && l.id !== locations[0]?.id)?.id
  const chips: { l: string; code: string }[] = []
  if (base) chips.push({ l: expected ? 'Верный товар' : base.sku, code: base.barcode })
  if (wrong) chips.push({ l: expected ? 'Другой товар' : wrong.sku, code: wrong.barcode })
  chips.push({ l: 'Неизвестный код', code: '2000000009996' })
  const cellA = expectedCell ?? locations[0]?.id
  if (cellA) chips.push({ l: `QR ${cellA}`, code: cellA })
  if (otherCell) chips.push({ l: `QR ${otherCell}`, code: otherCell })

  if (taskId && !task) {
    return (
      <MCard className="space-y-3 text-center">
        <p className="font-semibold">Задание #{taskId} не найдено</p>
        <Button big className="w-full" onClick={() => nav('/m/tasks')}>К списку заданий</Button>
      </MCard>
    )
  }

  const e = task ? endpoints(task) : null
  const stockOf = (p: Product) => stock.filter((r) => r.productId === p.id && r.qty > 0)
  const cellView = !task && cell?.ok && cell.id ? cellItems(stock, cell.id) : []

  return (
    <div className="space-y-4">
      {task && e && (
        <MCard className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted">Задание #{task.id} · {TASK_LABEL[task.type]}</div>
            <div className="text-sm font-semibold">{task.qty} шт.</div>
          </div>
          <div className="font-bold">{expected?.name} <span className="font-normal text-muted">· {expected?.sku}</span></div>
          <div className="flex flex-wrap items-center gap-2"><Chip>{e.from}</Chip><span className="text-muted">→</span><Chip to>{e.to}</Chip></div>
          <div className="flex gap-2 text-sm">
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${productOk ? 'bg-accent text-on-accent' : 'bg-empty text-muted'}`}>
              <Package size={14} /> Товар {productOk ? '✓' : '—'}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${cell?.ok ? 'bg-accent text-on-accent' : cell && !cell.ok ? 'bg-danger-bg text-danger' : 'bg-empty text-muted'}`}>
              <MapPin size={14} /> {cellLabel} {cell?.ok ? '✓' : cell ? '✕' : '(необяз.)'}
            </span>
          </div>
          {task.status === 'done' && <p className="rounded-xl bg-accent p-3 text-sm font-semibold text-on-accent">Задание уже выполнено — повторное подтверждение остатки не меняет</p>}
        </MCard>
      )}

      <MCard className="space-y-3">
        <CameraScanner active={cameraOn} onCode={(code) => void handle(code)} onError={() => setCameraOn(false)} />
        <div className="flex gap-2">
          <Button big variant={cameraOn ? 'ghost' : 'primary'} className="flex-1" onClick={() => setCameraOn(!cameraOn)}>
            {cameraOn ? <><CameraOff size={20} /> Выключить</> : <><Camera size={20} /> Включить камеру</>}
          </Button>
          {adapters.scanner && <Button big variant="ghost" onClick={runTerminal}><ScanLine size={20} /> ТСД</Button>}
        </div>
        <form onSubmit={(ev) => { ev.preventDefault(); submitManual() }} className="flex gap-2">
          <div className="flex-1"><Input big icon={Keyboard} placeholder="Штрихкод, SKU или адрес ячейки" value={manual} onChange={(ev) => setManual(ev.target.value)} inputMode="text" autoComplete="off" /></div>
          <Button big type="submit" disabled={!manual.trim()}>OK</Button>
        </form>
        <details className="text-sm">
          <summary className="cursor-pointer select-none py-1 font-semibold text-primary">Эмуляция сканера (для демо без камеры)</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {chips.map((c) => (
              <button key={c.l} onClick={() => void handle(c.code)} title={c.code}
                className="min-h-11 rounded-xl border border-line bg-card px-3 text-sm font-semibold active:bg-accent">{c.l}</button>
            ))}
          </div>
        </details>
      </MCard>

      {last && (
        <MCard className={last.ok ? 'border-primary' : 'border-danger'}>
          <div className="flex items-start gap-3">
            {last.ok ? <CheckCircle2 size={28} className="shrink-0 text-ok" /> : <XCircle size={28} className="shrink-0 text-danger" />}
            <div className="min-w-0">
              <div className={`font-bold ${last.ok ? '' : 'text-danger'}`}>{last.title}</div>
              <div className="text-sm text-muted">{last.message}</div>
              <div className="mt-1 text-xs text-muted">Код: <code>{last.code}</code></div>
            </div>
          </div>
          {last.ok && last.kind === 'product' && productOk && (
            <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="text-muted">{productOk.product.category} · EAN-13 {productOk.product.barcode}</div>
              {stockOf(productOk.product).length
                ? stockOf(productOk.product).map((r) => <div key={r.locationId} className="flex justify-between"><b>{r.locationId}</b><span>{r.qty} {productOk.product.unit}</span></div>)
                : <div className="text-muted">Нет на складе</div>}
            </div>
          )}
          {last.ok && last.kind === 'cell' && !task && (
            <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              {cellView.length
                ? cellView.map((r) => <div key={r.productId} className="flex justify-between"><span>{pm.get(r.productId)?.name}</span><b>{r.qty} {pm.get(r.productId)?.unit}</b></div>)
                : <div className="text-muted">Ячейка пуста</div>}
            </div>
          )}
        </MCard>
      )}

      {task && task.status !== 'done' && (
        <MCard className="space-y-3">
          <div className="text-sm font-medium text-muted">Фактическое количество</div>
          <Stepper value={qty} max={task.qty} onChange={setQty} disabled={!productOk} />
          {err && <p className="rounded-xl bg-danger-bg p-3 text-sm font-semibold text-danger">{err}</p>}
          <Button big className="w-full" disabled={!canConfirm} onClick={confirm}>
            {busy ? 'Проводим…' : productOk ? 'Подтвердить' : 'Сначала отсканируйте товар'}
          </Button>
        </MCard>
      )}

      {history.length > 1 && (
        <div className="space-y-1">
          <div className="px-1 text-sm font-medium text-muted">Последние сканирования</div>
          {history.slice(1).map((h) => (
            <div key={h.id} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
              {h.ok ? <CheckCircle2 size={16} className="shrink-0 text-ok" /> : <XCircle size={16} className="shrink-0 text-danger" />}
              <code className="shrink-0">{h.code}</code>
              <span className="min-w-0 flex-1 truncate text-muted">{h.title}</span>
              <span className="shrink-0 text-xs text-muted">{fmtTime(h.time)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
