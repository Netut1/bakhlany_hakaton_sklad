import { create } from 'zustand'
import type { Role } from '../config/nav'

export type ReqStatus = 'new' | 'approved' | 'rejected'
export interface Msg { from: 'user' | 'admin'; text: string; time: string }
export interface Req { id: number; user: string; role: Role; subject: string; status: ReqStatus; messages: Msg[] }

const at = (h: number, m: number) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString() }
const SEED: Req[] = [
  { id: 4, user: 'keeper', role: 'keeper', subject: 'Не работает сканер на ТСД-02', status: 'new', messages: [
    { from: 'user', text: 'Сканер на ТСД-02 перестал читать штрихкоды. Прошу выдать замену или проверить устройство.', time: at(14, 20) }] },
  { id: 3, user: 'operator', role: 'operator', subject: 'Доступ к выгрузке журнала операций', status: 'new', messages: [
    { from: 'user', text: 'Нужна возможность выгружать журнал операций за смену в файл для отчёта.', time: at(13, 45) }] },
  { id: 2, user: 'keeper', role: 'keeper', subject: 'Сброс пароля', status: 'approved', messages: [
    { from: 'user', text: 'Забыл пароль от учётной записи, прошу сбросить.', time: at(11, 5) },
    { from: 'admin', text: 'Пароль сброшен, временный пароль передан лично.', time: at(11, 12) }] },
  { id: 1, user: 'operator', role: 'operator', subject: 'Увеличить вместимость ячеек зоны A', status: 'rejected', messages: [
    { from: 'user', text: 'Прошу увеличить вместимость ячеек зоны A до 150 единиц.', time: at(9, 30) },
    { from: 'admin', text: 'Отклонено: вместимость ограничена габаритами стеллажей.', time: at(9, 50) }] },
]

interface ReqState { items: Req[]; send: (id: number, text: string) => void; decide: (id: number, s: 'approved' | 'rejected', text: string) => void }
export const useRequests = create<ReqState>((set) => {
  const patch = (id: number, f: (r: Req) => Req) => set((s) => ({ items: s.items.map((r) => (r.id === id ? f(r) : r)) }))
  return {
    items: SEED,
    send: (id, text) => patch(id, (r) => ({ ...r, messages: [...r.messages, { from: 'admin', text, time: new Date().toISOString() }] })),
    decide: (id, status, text) => patch(id, (r) => ({
      ...r, status,
      messages: [...r.messages, { from: 'admin', text: text || (status === 'approved' ? 'Запрос одобрен.' : 'Запрос отклонён.'), time: new Date().toISOString() }],
    })),
  }
})
