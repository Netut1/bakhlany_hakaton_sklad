import type { Operation, Product, Task } from '../api/types'
import { TASK_LABEL } from '../api/types'

const esc = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Колонки — как в operations_empty_template.csv из датасета хакатона */
export const JOURNAL_COLUMNS = [
  'operation_id', 'task_id', 'operation_type', 'product_id', 'sku', 'source_location_id', 'target_location_id',
  'planned_quantity', 'actual_quantity', 'operator_id', 'confirmed_at', 'idempotency_key', 'result',
] as const

export function operationsToCsv(ops: Operation[], products: Product[], tasks: Task[]): string {
  const pm = new Map(products.map((p) => [p.id, p]))
  const tm = new Map(tasks.map((t) => [t.id, t]))
  const rows = ops.map((o) => {
    const planned = (o.taskId != null ? tm.get(o.taskId)?.qty : undefined) ?? o.qty
    return [
      o.id, o.taskId ?? '', TASK_LABEL[o.type], o.productId, pm.get(o.productId)?.sku ?? '', o.source ?? '', o.target ?? '',
      planned, o.status === 'done' ? o.qty : 0, o.operator, o.time, o.idempotencyKey,
      o.status === 'done' ? 'done' : `error: ${o.message ?? ''}`,
    ].map(esc).join(',')
  })
  return '\uFEFF' + [JOURNAL_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}

/** Скачивание текстового файла в браузере / Electron */
export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
