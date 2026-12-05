import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ScanLine, XCircle } from 'lucide-react'
import { Badge, Button, cx } from '../../components/ui'
import { BackLink, Chip, MCard, Stepper } from '../../components/mobile'
import { useWms } from '../../store/wms'
import { useAuth, useScan, useToast } from '../../store/app'
import { TASK_LABEL, endpoints } from '../../api/types'

export default function TaskCard() {
  const tid = Number(useParams().id)
  const { tasks, products, startTask, confirmTask } = useWms()
  const user = useAuth((s) => s.user)!
  const scan = useScan()
  const push = useToast((s) => s.push)
  const nav = useNavigate()
  const t = tasks.find((x) => x.id === tid)
  const p = products.find((x) => x.id === t?.productId)
  const [qty, setQty] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // открыл задание — оно переходит «В работе»; скан от другого задания сбрасываем
  useEffect(() => { if (t && (t.status === 'planned' || t.status === 'waiting')) startTask(t.id) }, [t?.id])
  useEffect(() => { if (scan.taskId !== null && scan.taskId !== tid) scan.reset() }, [tid])

  if (!t || !p) return <div><BackLink to="/m/tasks" label="К списку" /><p className="text-base text-muted">Задание не найдено</p></div>

  const e = endpoints(t), done = t.status === 'done'
  const q = qty ?? t.qty
  const mine = scan.taskId === tid
  const ok = mine && scan.status === 'ok', bad = mine && (scan.status === 'mismatch' || scan.status === 'unknown')

  const confirm = async () => {
    setBusy(true); setErr('')
    const r = await confirmTask(t.id, { qty: q, code: done ? p.barcode : scan.code, operator: user.login })
    setBusy(false)
    if (!r.ok) { setErr(r.error); push(r.error, 'err'); return }
    if (r.duplicate) { push('Задание уже выполнено — остатки не изменены', 'info'); return }
    scan.reset(); nav(`/m/tasks/${t.id}/result`, { replace: true })
  }

  return (
    <div className="flex min-h-full flex-col">
      <BackLink to="/m/tasks" label="К списку" />
      <div className="flex-1 space-y-3">
        <MCard>
          <div className="flex items-center justify-between">
            <span className="text-xl font-extrabold">{TASK_LABEL[t.type]}</span><Badge status={t.status} big />
          </div>
          <div className="mt-2 text-lg font-bold">{p.name}</div>
          <div className="text-base text-muted">{p.sku} · {p.barcode}</div>
          <div className="mt-4 flex items-center gap-2">
            <Chip>{e.from}</Chip><ArrowRight size={22} className="shrink-0 text-muted" /><Chip to>{e.to}</Chip>
          </div>
          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-base text-muted">Плановое количество</span>
            <span className="text-2xl font-extrabold tabular-nums">{t.qty} шт.</span>
          </div>
        </MCard>

        {done ? (
          <MCard className="bg-accent text-on-accent"><b className="text-base">Задание выполнено: {t.actualQty ?? t.qty} шт.</b></MCard>
        ) : (
          <>
            <MCard>
              <div className="mb-3 text-lg font-bold">Сканировать товар</div>
              <div className={cx('flex items-center gap-3 rounded-xl p-3 text-base font-semibold',
                ok ? 'bg-accent text-on-accent' : bad ? 'bg-danger-bg text-danger' : 'bg-empty text-muted')}>
                {ok ? <CheckCircle2 size={26} /> : bad ? <XCircle size={26} /> : <ScanLine size={26} />}
                <div className="min-w-0">
                  <div>{ok ? 'Совпал' : bad ? scan.message : 'Ожидает скана'}</div>
                  {mine && scan.code && <div className="truncate text-sm font-normal opacity-80">{scan.code}</div>}
                </div>
              </div>
              <Button variant="ghost" big className="mt-3 w-full" onClick={() => nav(`/m/scan?task=${t.id}`)}><ScanLine size={22} /> {ok || bad ? 'Сканировать заново' : 'Сканировать'}</Button>
            </MCard>
            <MCard>
              <div className="mb-3 text-lg font-bold">Фактическое количество</div>
              <Stepper value={q} max={t.qty} onChange={setQty} />
            </MCard>
          </>
        )}
        {err && <MCard className="border-danger bg-danger-bg text-danger"><b className="text-base">{err}</b></MCard>}
      </div>

      <div className="sticky bottom-0 -mx-4 -mb-4 mt-3 border-t border-line bg-card p-4">
        {done
          ? <Button variant="ghost" big className="w-full" onClick={confirm} disabled={busy}>Подтвердить повторно</Button>
          : <Button big className="w-full" onClick={confirm} disabled={!ok || busy}>Подтвердить</Button>}
        {!done && !ok && <p className="mt-2 text-center text-base text-muted">Сначала отсканируйте товар</p>}
      </div>
    </div>
  )
}
