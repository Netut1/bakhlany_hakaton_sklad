import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type ReactNode, type ElementType } from 'react'
import { Check, X, AlertCircle, Info } from 'lucide-react'
import { useToast } from '../module/hooks'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

// ---- Button ----
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; big?: boolean }
export function Button({ variant = 'primary', big, className, ...p }: BtnProps) {
  const v = {
    primary: 'bg-primary text-white hover:bg-primary-h',
    ghost: 'bg-card text-fg border border-line hover:bg-accent',
    danger: 'bg-danger text-white hover:opacity-90',
  }[variant]
  return (
    <button
      {...p}
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none',
        big ? 'h-14 px-6 text-base' : 'h-10 px-4 text-sm', v, className)}
    />
  )
}

// ---- Input ----
type InProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; icon?: ElementType; big?: boolean; error?: string }
export function Input({ label, icon: Icon, big, error, className, ...p }: InProps) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-sm font-medium text-muted">{label}</span>}
      <span className="relative block">
        {Icon && <Icon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />}
        <input
          {...p}
          className={cx('w-full rounded-xl border bg-card text-fg outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20',
            big ? 'h-14 text-base' : 'h-10 text-sm', Icon ? 'pl-10 pr-3' : 'px-3', error ? 'border-danger' : 'border-line', className)}
        />
      </span>
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  )
}

// ---- Card ----
export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-card border border-line bg-card shadow-card', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-base font-bold">{title}</h2>{action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

// ---- Badge ----
export type Status = 'in_progress' | 'waiting' | 'planned' | 'done' | 'error'
const BADGE: Record<Status, { t: string; c: string }> = {
  in_progress: { t: 'В работе', c: 'bg-accent text-on-accent' },
  waiting: { t: 'Ожидает', c: 'bg-info-bg text-info' },
  planned: { t: 'Планируется', c: 'bg-empty text-muted' },
  done: { t: 'Выполнено', c: 'bg-accent text-on-accent' },
  error: { t: 'Ошибка', c: 'bg-danger-bg text-danger' },
}
export function Badge({ status, big }: { status: Status; big?: boolean }) {
  const b = BADGE[status]
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold', big ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs', b.c)}>
      {status === 'done' && <Check size={12} strokeWidth={3} />}
      {status === 'error' && <AlertCircle size={12} />}
      {b.t}
    </span>
  )
}

// ---- Table ----
export interface Col<T> { key: string; title: string; render?: (r: T) => ReactNode; className?: string }
export function Table<T>({ cols, rows, onRow, empty = 'Нет данных' }: { cols: Col<T>[]; rows: T[]; onRow?: (r: T) => void; empty?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            {cols.map((c) => <th key={c.key} className={cx('px-3 py-2 font-medium', c.className)}>{c.title}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} onClick={() => onRow?.(r)} className={cx('border-t border-line', onRow && 'cursor-pointer hover:bg-accent/50')}>
              {cols.map((c) => (
                <td key={c.key} className={cx('px-3 py-2.5', c.className)}>
                  {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={cols.length} className="py-8 text-center text-muted">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

// ---- Modal / Drawer ----
export function Modal({ open, title, onClose, children, side }: { open: boolean; title: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className={cx('flex max-h-full flex-col rounded-card border border-line bg-card shadow-card',
          side ? 'ml-auto h-full w-full max-w-md' : 'm-auto w-full max-w-lg')}>
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-accent"><X size={20} /></button>
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

// ---- Toast host ----
export function ToastHost() {
  const items = useToast((s) => s.items)
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} className={cx('pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-card',
          t.kind === 'ok' && 'bg-primary text-white', t.kind === 'err' && 'bg-danger text-white', t.kind === 'info' && 'bg-fg text-bg')}>
          {t.kind === 'ok' ? <Check size={16} /> : t.kind === 'err' ? <AlertCircle size={16} /> : <Info size={16} />}{t.text}
        </div>
      ))}
    </div>
  )
}

// ---- KpiCard ----
export function KpiCard({ icon: Icon, label, value }: { icon: ElementType; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-card p-4 shadow-card">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-on-accent"><Icon size={24} /></div>
      <div>
        <div className="text-sm text-muted">{label}</div>
        <div className="text-2xl font-extrabold leading-tight">{value}</div>
      </div>
    </div>
  )
}

// ---- Logo ----
export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <div className={cx('flex items-center gap-2', light ? 'text-white' : 'text-primary')}>
      <span className="text-[28px] font-black leading-none tracking-tighter">1С</span>
      {!compact && <span className="text-[11px] font-extrabold leading-[1.05] tracking-wide">SMART<br />WAREHOUSE</span>}
    </div>
  )
}

// ---- Select ----
export function Select({ label, big, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; big?: boolean }) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-sm font-medium text-muted">{label}</span>}
      <select {...p} className={cx('w-full rounded-xl border border-line bg-card px-3 text-fg outline-none focus:border-primary focus:ring-2 focus:ring-primary/20', big ? 'h-14 text-base' : 'h-10 text-sm', className)}>
        {children}
      </select>
    </label>
  )
}

// ---- Segmented ----
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { v: T; l: string }[]; className?: string }) {
  return (
    <div className={cx('inline-flex rounded-xl bg-empty p-1', className)}>
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)}
          className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors', value === o.v ? 'bg-primary text-white' : 'text-muted hover:text-fg')}>
          {o.l}
        </button>
      ))}
    </div>
  )
}
