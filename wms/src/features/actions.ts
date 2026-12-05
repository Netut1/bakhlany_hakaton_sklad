import { useCallback } from 'react'
import type { Result } from '../api/types'
import { useAdapters, useCtx, useToast } from '../module/hooks'
import type { WmsEvent } from '../module/ports'

/**
 * Общая обвязка мутаций модулей: вызвать порт → показать результат → обновить состояние → сообщить хосту.
 * Страницы не знают про сторы и события, а новый модуль получает то же поведение одной строкой.
 */
export function useMutation() {
  const { wms, emit } = useCtx()
  const push = useToast((s) => s.push)
  return useCallback(async <T,>(run: () => Promise<Result<T>>, o: { ok: string | ((d: T) => string); event?: (d: T) => WmsEvent }): Promise<Result<T>> => {
    let r: Result<T>
    try { r = await run() } catch (e) { r = { ok: false, error: e instanceof Error ? e.message : 'Сервер недоступен' } }
    if (r.ok) {
      push(typeof o.ok === 'function' ? o.ok(r.data) : o.ok, 'ok')
      const ev = o.event?.(r.data); if (ev) emit(ev)
      await wms.getState().refresh()
    } else push(r.error, 'err')
    return r
  }, [wms, emit, push])
}

/** Порты редактирования: есть и правильная роль → страница показывает кнопки изменения */
export function useCanEdit(port: 'warehouse' | 'catalog'): boolean {
  const { user } = useCtx()
  const adapters = useAdapters()
  return user.role === 'admin' && !!adapters[port]
}
