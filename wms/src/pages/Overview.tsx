import { Link } from 'react-router-dom'
import { Box, Archive, ShieldCheck, BarChart3, ArrowRight } from 'lucide-react'
import { Card, KpiCard } from '../components/ui'
import { WarehouseMap } from '../components/WarehouseMap'
import { CellPanel } from '../components/CellPanel'
import { ActiveTasks } from '../components/ActiveTasks'
import { OpsTable } from '../components/OpsTable'
import { useWms } from '../module/hooks'
import { isToday, occupiedCells, positions } from '../api/selectors'

export default function Overview() {
  const { stock, locations, tasks, operations } = useWms()
  const active = tasks.filter((t) => t.status !== 'done' && t.status !== 'error').length
  const today = operations.filter((o) => o.status === 'done' && isToday(o.time)).length
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Обзор склада</h1>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Box} label="Товарных позиций" value={positions(stock)} />
        <KpiCard icon={Archive} label="Ячеек занято" value={`${occupiedCells(stock, locations)} / ${locations.length}`} />
        <KpiCard icon={ShieldCheck} label="Активные задания" value={active} />
        <KpiCard icon={BarChart3} label="Операций сегодня" value={today} />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <WarehouseMap />
          <Card title="Последние операции" action={<Link to="/journal" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Все операции <ArrowRight size={14} /></Link>}>
            <OpsTable ops={operations.slice(0, 5)} />
          </Card>
        </div>
        <div className="space-y-5"><CellPanel /><ActiveTasks /></div>
      </div>
    </div>
  )
}
