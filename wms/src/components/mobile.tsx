import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Minus, Plus } from 'lucide-react'
import { cx } from './ui'

/** Крупный адресный бейдж (Откуда / Куда) */
export const Chip = ({ children, to }: { children: ReactNode; to?: boolean }) => (
  <span className={cx('inline-flex min-h-11 items-center rounded-xl px-3 text-lg font-extrabold', to ? 'bg-accent text-on-accent' : 'bg-empty text-fg')}>{children}</span>
)

export function BackLink({ to, label }: { to: string; label: string }) {
  const nav = useNavigate()
  return (
    <button onClick={() => nav(to)} className="mb-2 flex h-12 items-center gap-1 text-base font-semibold text-primary">
      <ChevronLeft size={22} /> {label}
    </button>
  )
}

/** Степпер количества: кнопки 56px */
export function Stepper({ value, min = 1, max, onChange, disabled }: { value: number; min?: number; max: number; onChange: (n: number) => void; disabled?: boolean }) {
  const btn = 'grid h-14 w-14 place-items-center rounded-xl border border-line bg-card text-fg active:bg-accent disabled:opacity-40'
  return (
    <div className="flex items-center justify-between gap-3">
      <button className={btn} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label="Меньше"><Minus size={26} /></button>
      <div className="text-4xl font-extrabold tabular-nums">{value}</div>
      <button className={btn} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="Больше"><Plus size={26} /></button>
    </div>
  )
}

export const MCard = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('rounded-card border border-line bg-card p-4 shadow-card', className)}>{children}</div>
)
