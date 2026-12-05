import type { StoragePort } from './ports'

/** localStorage с префиксом; если недоступен (SSR, запрет) — работает в памяти */
export function browserStorage(prefix = 'wms:'): StoragePort {
  const mem = new Map<string, string>()
  let ls: Storage | null = null
  try { ls = typeof window !== 'undefined' ? window.localStorage : null } catch { ls = null }
  return {
    get: (k) => { try { return ls ? ls.getItem(prefix + k) : mem.get(k) ?? null } catch { return mem.get(k) ?? null } },
    set: (k, v) => { try { if (ls) ls.setItem(prefix + k, v); else mem.set(k, v) } catch { mem.set(k, v) } },
    remove: (k) => { try { if (ls) ls.removeItem(prefix + k); mem.delete(k) } catch { mem.delete(k) } },
    subscribe: (k, cb) => {
      if (typeof window === 'undefined') return () => {}
      const h = (e: StorageEvent) => e.key === prefix + k && cb()
      window.addEventListener('storage', h)
      return () => window.removeEventListener('storage', h)
    },
  }
}
