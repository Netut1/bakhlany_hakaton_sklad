import { Card } from '../components/ui'
import { OpsTable } from '../components/OpsTable'
import { useWms } from '../store/wms'

export default function Journal() {
  const ops = useWms((s) => s.operations)
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Журнал операций</h1>
      <Card><OpsTable ops={ops} full /></Card>
    </div>
  )
}
