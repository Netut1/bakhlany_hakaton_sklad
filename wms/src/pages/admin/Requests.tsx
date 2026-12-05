import { useEffect, useRef, useState } from 'react'
import { Check, Send } from 'lucide-react'
import { Button, Input, cx } from '../../components/ui'
import { useRequests, type ReqStatus } from '../../store/requests'
import { useToast } from '../../store/app'
import { ROLE_LABEL } from '../../config/nav'

const ST: Record<ReqStatus, { t: string; c: string }> = {
  new: { t: 'Новый', c: 'bg-info-bg text-info' },
  approved: { t: 'Одобрен', c: 'bg-accent text-on-accent' },
  rejected: { t: 'Отклонён', c: 'bg-danger-bg text-danger' },
}
const Chip = ({ s }: { s: ReqStatus }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', ST[s].c)}>
    {s === 'approved' && <Check size={12} strokeWidth={3} />}{ST[s].t}
  </span>
)
const hm = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export default function Requests() {
  const { items, send, decide } = useRequests()
  const push = useToast((s) => s.push)
  const [sel, setSel] = useState(items[0].id), [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const r = items.find((x) => x.id === sel)!
  const open = r.status === 'new'
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [sel, r.messages.length])

  const act = (st: 'approved' | 'rejected') => {
    if (st === 'rejected' && !text.trim()) return push('Укажите причину отклонения в комментарии', 'err')
    decide(r.id, st, text.trim()); setText('')
    push(st === 'approved' ? 'Запрос одобрен' : 'Запрос отклонён', st === 'approved' ? 'ok' : 'info')
  }
  const comment = () => { if (text.trim()) { send(r.id, text.trim()); setText('') } }

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Запросы пользователей</h1>
      <div className="grid h-[calc(100vh-11rem)] min-h-[420px] overflow-hidden rounded-card border border-line bg-card shadow-card md:grid-cols-[340px_1fr]">
        <ul className="overflow-y-auto border-r border-line">
          {items.map((x) => (
            <li key={x.id}>
              <button onClick={() => { setSel(x.id); setText('') }} className={cx('w-full border-b border-line p-4 text-left', x.id === sel ? 'bg-accent' : 'hover:bg-empty')}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold">{x.subject}</span><Chip s={x.status} /></div>
                <div className="mt-1 text-xs text-muted">{ROLE_LABEL[x.role]} · {x.user} · {hm(x.messages[0].time)}</div>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex min-h-0 flex-col">
          <header className="flex items-center justify-between border-b border-line px-5 py-3">
            <div className="min-w-0"><div className="truncate font-bold">{r.subject}</div><div className="text-xs text-muted">Запрос #{r.id} · {ROLE_LABEL[r.role]} ({r.user})</div></div>
            <Chip s={r.status} />
          </header>
          <div ref={box} className="flex-1 space-y-3 overflow-y-auto p-5">
            {r.messages.map((m, i) => (
              <div key={i} className={cx('flex', m.from === 'admin' && 'justify-end')}>
                <div className={cx('max-w-[75%] rounded-2xl px-4 py-2.5 text-sm', m.from === 'admin' ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-empty')}>
                  <div>{m.text}</div><div className="mt-1 text-[11px] opacity-70">{m.from === 'admin' ? 'Администратор' : r.user} · {hm(m.time)}</div>
                </div>
              </div>
            ))}
          </div>
          <footer className="space-y-3 border-t border-line p-4">
            <div className="flex gap-2">
              <div className="flex-1"><Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && comment()} disabled={!open} placeholder={open ? 'Комментарий администратора…' : 'Решение по запросу принято'} /></div>
              <Button variant="ghost" onClick={comment} disabled={!open || !text.trim()} aria-label="Отправить"><Send size={16} /></Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="danger" onClick={() => act('rejected')} disabled={!open}>Отклонить</Button>
              <Button onClick={() => act('approved')} disabled={!open}>Одобрить</Button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
