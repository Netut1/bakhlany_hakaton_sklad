import type { ReactNode } from 'react'
import { AlertCircle, Download } from 'lucide-react'
import { Button, Modal } from '../components/ui'
import { downloadText } from '../lib/journalCsv'
import { qrSvg } from './catalog/qr'
import { ean13Svg } from './catalog/ean13'

/** Строка «подпись — значение» для карточек */
export const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 text-sm last:border-0">
    <span className="text-muted">{label}</span><span className="text-right font-semibold">{children}</span>
  </div>
)

/** Полоса заполнения; от 90% окрашивается как предупреждение */
export function FillBar({ pct }: { pct: number }) {
  return (
    <div className="h-2 min-w-16 overflow-hidden rounded-full bg-empty" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${pct >= 90 ? 'bg-warn' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Подтверждение удаления. Если удалять нельзя — показывает причины, а кнопки удаления нет */
export function ConfirmDelete({ open, title, what, blockers, busy, onConfirm, onClose }: {
  open: boolean; title: string; what: string; blockers: string[]; busy?: boolean; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {blockers.length ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl bg-danger-bg p-3 text-sm text-danger"><AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div><p className="font-semibold">Удалить нельзя</p><ul className="mt-1 list-disc pl-4">{blockers.map((b) => <li key={b}>{b}</li>)}</ul></div>
          </div>
          <div className="flex justify-end"><Button variant="ghost" onClick={onClose}>Понятно</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm">Удалить {what}? Действие нельзя отменить.</p>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Отмена</Button><Button variant="danger" onClick={onConfirm} disabled={busy}>Удалить</Button></div>
        </div>
      )}
    </Modal>
  )
}

/** Картинка кода + «Скачать SVG». Строка svg получена из наших генераторов (только цифры/текст адреса), не от пользователя как HTML */
function CodeImage({ svg, caption, file }: { svg: string; caption: string; file: string }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <div className="overflow-hidden rounded-lg border border-line bg-white p-1" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="text-xs text-muted">{caption}</figcaption>
      <button onClick={() => downloadText(file, svg, 'image/svg+xml')} className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><Download size={12} /> Скачать SVG</button>
    </figure>
  )
}

/** Штрихкод EAN-13; если в справочнике не 13 цифр — показываем текст, а не ломаем карточку */
export function BarcodeImage({ code }: { code: string }) {
  let svg: string | null = null
  try { svg = ean13Svg(code, { module: 2, height: 56 }) } catch { svg = null }
  return svg ? <CodeImage svg={svg} caption={`EAN-13 ${code}`} file={`ean13-${code}.svg`} /> : <p className="text-xs text-muted">Штрихкод {code} не EAN-13 — этикетку построить нельзя</p>
}
export function QrImage({ text, caption }: { text: string; caption?: string }) {
  let svg: string | null = null
  try { svg = qrSvg(text, { module: 3 }) } catch { svg = null }
  return svg ? <CodeImage svg={svg} caption={caption ?? `QR · ${text}`} file={`qr-${text.replace(/[^\w-]/g, '_')}.svg`} /> : null
}
