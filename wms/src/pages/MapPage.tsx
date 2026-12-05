import { WarehouseMap } from '../components/WarehouseMap'
import { CellPanel } from '../components/CellPanel'

export default function MapPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Карта склада</h1>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2"><WarehouseMap /></div>
        <CellPanel />
      </div>
    </div>
  )
}
