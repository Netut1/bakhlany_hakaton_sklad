import { useLocation } from 'react-router-dom'
import { Card } from '../components/ui'
import { NAV } from '../config/nav'

export default function Stub() {
  const { pathname } = useLocation()
  const all = Object.values(NAV).flat()
  const title = all.find((i) => i.to === pathname)?.label ?? 'Раздел'
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">{title}</h1>
      <Card><p className="text-muted">Раздел будет реализован на следующих этапах.</p></Card>
    </div>
  )
}
