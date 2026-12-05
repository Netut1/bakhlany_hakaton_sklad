import { Fragment, useRef, useState, type PointerEvent as RPE } from 'react'
import { Plus, Minus } from 'lucide-react'
import { Card, cx } from './ui'
import { useWms } from '../module/hooks'
import { useConfig, useUi } from '../module/hooks'
import { cellQty, searchCells } from '../api/selectors'

/** Общая логика для 2D и 3D: состояние ячеек (выбрана / найдена / в операции / ошибка) */
function useCellView() {
  const { locations, stock, tasks, operations, products } = useWms()
  const { cell, setCell, query } = useUi()
  const found = searchCells(query, products, stock, locations)
  const inOp = new Set(tasks.filter((t) => t.status === 'in_progress').flatMap((t) => [t.source, t.target]).filter(Boolean) as string[])
  const failed = new Set(operations.filter((o) => o.status === 'error' && Date.now() - +new Date(o.time) < 30000).flatMap((o) => [o.source, o.target]).filter(Boolean) as string[])
  const zones = [...new Set(locations.map((l) => l.zone))]
  const qty = (id: string) => cellQty(stock, id)
  const yellow = (id: string) => cell === id || found.has(id) || inOp.has(id)
  return { locations, cell, setCell, found, failed, zones, qty, yellow }
}
type View = ReturnType<typeof useCellView>

export function WarehouseMap() {
  const v = useCellView()
  const allow3d = useConfig().features?.map3d !== false
  const [mode, setMode] = useState<'2d' | '3d'>('2d')
  const [zoom, setZoom] = useState(1)
  const z = (d: number) => setZoom(Math.min(1.6, Math.max(0.8, +(zoom + d).toFixed(1))))
  const pill = (m: '2d' | '3d') => cx('rounded-full px-3 py-1', mode === m ? 'bg-primary text-white' : 'text-muted hover:text-fg')

  return (
    <Card title="Карта склада" action={
      <div className="flex items-center gap-2">
        {allow3d && (
          <div className="inline-flex rounded-full bg-empty p-0.5 text-xs font-bold">
            <button className={pill('2d')} onClick={() => setMode('2d')}>2D</button>
            <button className={pill('3d')} onClick={() => setMode('3d')}>3D</button>
          </div>
        )}
        <div className="flex flex-col overflow-hidden rounded-lg border border-line">
          <button onClick={() => z(0.2)} aria-label="Приблизить" className="grid h-5 w-6 place-items-center hover:bg-accent"><Plus size={12} /></button>
          <button onClick={() => z(-0.2)} aria-label="Отдалить" className="grid h-5 w-6 place-items-center border-t border-line hover:bg-accent"><Minus size={12} /></button>
        </div>
      </div>
    }>
      {mode === '2d' || !allow3d ? <Grid2D v={v} zoom={zoom} /> : <Scene3D v={v} zoom={zoom} />}
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        <Legend c="bg-empty" t="Пусто" /><Legend c="bg-accent" t="Есть товар" /><Legend c="bg-warn-bg" t="Выбрана / в операции" /><Legend c="bg-danger-bg" t="Ошибка" />
      </div>
    </Card>
  )
}
const Legend = ({ c, t }: { c: string; t: string }) => <span className="flex items-center gap-1.5"><i className={cx('h-3 w-3 rounded', c)} />{t}</span>

// ---------------- 2D ----------------
function Grid2D({ v, zoom }: { v: View; zoom: number }) {
  return (
    <div className="overflow-x-auto">
      {v.zones.map((zone, zi) => (
        <div key={zone} className={cx('flex gap-2', zi > 0 && 'mt-3 border-t border-line pt-3')}>
          <div className="grid w-12 shrink-0 place-items-center rounded-xl bg-empty text-2xl font-extrabold">{zone}</div>
          <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: `repeat(10, minmax(${Math.round(62 * zoom)}px, 1fr))` }}>
            {v.locations.filter((l) => l.zone === zone).map((l) => {
              const q = v.qty(l.id), sel = v.cell === l.id
              const color = v.failed.has(l.id) ? 'bg-danger-bg text-danger' : v.yellow(l.id) ? 'bg-warn-bg text-fg' : q > 0 ? 'bg-accent text-fg' : 'bg-empty text-fg'
              return (
                <button key={l.id} onClick={() => v.setCell(l.id)} title={`${l.id}: ${q} шт.`} style={{ minHeight: Math.round(54 * zoom) }}
                  className={cx('flex flex-col items-center justify-center rounded-xl px-1 text-center transition-colors hover:brightness-95', color,
                    sel && 'ring-2 ring-primary', v.found.has(l.id) && !sel && 'ring-2 ring-warn')}>
                  <span className="text-[11px] font-bold leading-tight">{l.id}</span>
                  <span className="text-[11px] leading-tight text-muted">{q} шт.</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------- 3D (CSS 3D transforms, без библиотек) ----------------
const S = 56, G = 10, OX = 46          // размер ячейки, зазор, отступ под букву зоны
const W = OX + 10 * (S + G) - G, H = 5 * (S + G) - G
const DEFAULT_VIEW = { yaw: -25, pitch: 62 }

function Scene3D({ v, zoom }: { v: View; zoom: number }) {
  const [view, setView] = useState(DEFAULT_VIEW)
  const dragged = useRef(false)

  // вращение: тянем мышью / пальцем; клик без движения — выбор ячейки
  const onDown = (e: RPE) => {
    const s = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch }
    dragged.current = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - s.x, dy = ev.clientY - s.y
      if (Math.abs(dx) + Math.abs(dy) > 4) dragged.current = true
      setView({ yaw: s.yaw + dx * 0.4, pitch: Math.min(85, Math.max(25, s.pitch - dy * 0.3)) })
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setTimeout(() => { dragged.current = false }, 0) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  return (
    <div className="relative h-[400px] cursor-grab select-none overflow-hidden rounded-xl bg-empty active:cursor-grabbing"
      style={{ perspective: 1500, touchAction: 'none' }} onPointerDown={onDown}>
      <div style={{
        position: 'absolute', left: '50%', top: '50%', width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2,
        transformStyle: 'preserve-3d', transform: `rotateX(${view.pitch}deg) rotateZ(${view.yaw}deg) scale(${zoom * 0.8})`,
      }}>
        {v.zones.map((zone, zi) => {
          const top = zi * 3 * (S + G)
          return (
            <Fragment key={zone}>
              <div style={{ position: 'absolute', left: 0, top: top - 6, width: W, height: 2 * S + G + 12, borderRadius: 12, background: 'var(--card)', border: '1px solid var(--line)', transform: 'translateZ(-1px)' }} />
              <div style={{ position: 'absolute', left: 0, top, width: OX - 12, height: 2 * S + G, display: 'grid', placeItems: 'center', fontSize: 34, fontWeight: 800, color: 'var(--muted)' }}>{zone}</div>
              {v.locations.filter((l) => l.zone === zone).map((l, k) => {
                const q = v.qty(l.id), cap = l.capacity
                const h = q > 0 ? 10 + Math.sqrt(Math.min(1, q / cap)) * 46 : 4
                const color = v.failed.has(l.id) ? 'var(--danger-bg)' : v.yellow(l.id) ? 'var(--warn-bg)' : q > 0 ? 'var(--accent)' : 'var(--empty)'
                return (
                  <Box key={l.id} x={OX + (k % 10) * (S + G)} y={top + Math.floor(k / 10) * (S + G)} h={h} color={color}
                    sel={v.cell === l.id} found={v.found.has(l.id)} id={l.id} q={q}
                    onClick={() => { if (!dragged.current) v.setCell(l.id) }} />
                )
              })}
            </Fragment>
          )
        })}
      </div>
      <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-muted">Перетащите, чтобы повернуть · клик по блоку выбирает ячейку</p>
      <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setView(DEFAULT_VIEW)}
        className="absolute right-2 top-2 rounded-lg border border-line bg-card px-2 py-1 text-xs font-semibold hover:bg-accent">Сбросить вид</button>
    </div>
  )
}

function Box({ x, y, h, color, sel, found, id, q, onClick }: { x: number; y: number; h: number; color: string; sel: boolean; found: boolean; id: string; q: number; onClick: () => void }) {
  const face = { position: 'absolute', background: color, border: '1px solid rgba(0,0,0,.2)', boxSizing: 'border-box' } as const
  return (
    <div onClick={onClick} title={`${id}: ${q} шт.`} style={{ position: 'absolute', left: x, top: y, width: S, height: S, transformStyle: 'preserve-3d', cursor: 'pointer' }}>
      <div style={{ ...face, left: 0, top: S, width: S, height: h, transformOrigin: '0 0', transform: 'rotateX(90deg)', filter: 'brightness(.85)' }} />
      <div style={{ ...face, left: 0, top: 0, width: S, height: h, transformOrigin: '0 0', transform: 'rotateX(90deg)', filter: 'brightness(.85)' }} />
      <div style={{ ...face, left: S, top: 0, width: h, height: S, transformOrigin: '0 0', transform: 'rotateY(-90deg)', filter: 'brightness(.7)' }} />
      <div style={{ ...face, left: 0, top: 0, width: h, height: S, transformOrigin: '0 0', transform: 'rotateY(-90deg)', filter: 'brightness(.7)' }} />
      <div style={{
        ...face, left: 0, top: 0, width: S, height: S, transform: `translateZ(${h}px)`, display: 'grid', placeItems: 'center', textAlign: 'center', color: 'var(--fg)',
        outline: sel ? '3px solid var(--primary)' : found ? '3px solid var(--warn)' : 'none', outlineOffset: -3,
      }}>
        <span style={{ fontSize: 10, lineHeight: 1.15, fontWeight: 700 }}>{id}<br /><span style={{ fontWeight: 500, opacity: 0.75 }}>{q} шт.</span></span>
      </div>
    </div>
  )
}
