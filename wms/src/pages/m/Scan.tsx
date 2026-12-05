import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ScanLine, XCircle } from 'lucide-react'
import { Button, Input, cx } from '../../components/ui'
import { BackLink, MCard } from '../../components/mobile'
import { useWms } from '../../store/wms'
import { useScan } from '../../store/app'
import { api } from '../../api/mockApi'
import type { ScanResult } from '../../api/types'

export default function Scan() {
  const [sp] = useSearchParams()
  const taskId = sp.get('task') ? Number(sp.get('task')) : null
  const { tasks, products, stock } = useWms()
  const scan = useScan(), nav = useNavigate()
  const t = tasks.find((x) => x.id === taskId)
  const tp = products.find((p) => p.id === t?.productId)
  const [manual, setManual] = useState('')
  const [res, setRes] = useState<(ScanResult & { code: string }) | null>(null)

  const run = async (code: string) => {
    if (!code.trim()) return
    const r = await api.scan(code, t?.productId)
    setRes({ ...r, code })
    navigator.vibrate?.(r.ok ? 40 : [80, 40, 80])
    if (t) scan.patch({ taskId: t.id, code, status: r.ok ? 'ok' : r.kind, message: r.ok ? '' : r.error })
  }
  // «Эмулировать скан»: в задании — верный код; без задания — случайный товар со склада
  const emulate = () => {
    if (tp) return run(tp.barcode)
    const row = stock[Math.floor(Math.random() * stock.length)]
    run(products.find((p) => p.id === row?.productId)?.barcode ?? '')
  }
  const wrong = products.find((p) => p.sku === (tp?.sku === 'SKU-0002' ? 'SKU-0001' : 'SKU-0002'))!

  const good = res?.ok
  const where = res?.ok ? stock.filter((r) => r.productId === res.product.id && r.qty > 0).map((r) => `${r.locationId} — ${r.qty} шт.`).join(', ') : ''

  return (
    <div className="space-y-3">
      {t && <BackLink to={`/m/tasks/${t.id}`} label={`К заданию #${t.id}`} />}
      {t && tp && <MCard><span className="text-base">Ожидается: <b>{tp.name}</b> · {tp.sku}</span></MCard>}

      <div className={cx('relative aspect-[4/3] overflow-hidden rounded-2xl bg-fg/90', res && (good ? 'ring-4 ring-ok' : 'ring-4 ring-danger'))}>
        {['left-4 top-4 border-l-4 border-t-4', 'right-4 top-4 border-r-4 border-t-4', 'bottom-4 left-4 border-b-4 border-l-4', 'bottom-4 right-4 border-b-4 border-r-4'].map((c) => (
          <i key={c} className={cx('absolute h-10 w-10 rounded-sm border-white', c)} />
        ))}
        {!res && <i className="scanline" />}
        <p className="absolute inset-x-0 bottom-6 text-center text-base text-white/80">Наведите камеру на штрихкод</p>
      </div>

      <Button big className="w-full" onClick={emulate}><ScanLine size={22} /> Эмулировать скан</Button>

      {res && (
        <MCard className={cx(good ? 'border-ok bg-accent text-on-accent' : 'border-danger bg-danger-bg text-danger')}>
          <div className="flex items-start gap-3">
            {good ? <CheckCircle2 size={30} /> : <XCircle size={30} />}
            <div className="min-w-0 text-base">
              <div className="text-xl font-extrabold">{res.ok ? (t ? 'Товар совпал' : 'Товар найден') : res.error}</div>
              {res.ok && <div className="mt-1">{res.product.name} · {res.product.sku}</div>}
              {res.ok && !t && <div className="mt-1 opacity-80">{where || 'На складе остатка нет'}</div>}
              {!res.ok && res.kind === 'mismatch' && <div className="mt-1">{res.product?.name}. Ожидался {tp?.sku}</div>}
              {!res.ok && res.kind === 'unknown' && <div className="mt-1">Код: {res.code}</div>}
              {!res.ok && t && <div className="mt-2 font-bold">Подтверждение заблокировано</div>}
            </div>
          </div>
          {good && t && <Button big className="mt-4 w-full" onClick={() => nav(`/m/tasks/${t.id}`)}>К заданию</Button>}
        </MCard>
      )}

      <MCard>
        <Input big label="Ввести код вручную" inputMode="numeric" placeholder="Штрихкод или SKU" value={manual}
          onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run(manual)} />
        <Button variant="ghost" big className="mt-3 w-full" onClick={() => run(manual)} disabled={!manual.trim()}>Проверить код</Button>
      </MCard>

      <MCard>
        <div className="mb-2 text-base font-bold">Для демонстрации</div>
        <div className="grid gap-2">
          <Button variant="ghost" big onClick={() => run(wrong.barcode)}>Чужой товар ({wrong.sku})</Button>
          <Button variant="ghost" big onClick={() => run('2000000009996')}>Неизвестный код</Button>
        </div>
      </MCard>
    </div>
  )
}
