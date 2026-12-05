import { Navigate, Route, Routes } from 'react-router-dom'
import { HOME } from '../config/nav'
import { useAuth, useNav } from './hooks'
import DesktopLayout from '../layouts/DesktopLayout'
import MobileLayout from '../layouts/MobileLayout'
import Stub from '../pages/Stub'
import Overview from '../pages/Overview'
import Tasks from '../pages/Tasks'
import Stock from '../pages/Stock'
import MapPage from '../pages/MapPage'
import Journal from '../pages/Journal'
import Products from '../pages/Products'
import TaskList from '../pages/m/TaskList'
import TaskCard from '../pages/m/TaskCard'
import TaskResult from '../pages/m/TaskResult'
import Scan from '../pages/m/Scan'
import MobileJournal from '../pages/m/Journal'
import DbPage from '../pages/admin/Db'
import Requests from '../pages/admin/Requests'
import Upload from '../pages/admin/Upload'

const PAGES: Record<string, JSX.Element> = {
  '/': <Overview />, '/tasks': <Tasks />, '/stock': <Stock />, '/map': <MapPage />, '/journal': <Journal />, '/products': <Products />,
  '/admin/db': <DbPage />, '/admin/requests': <Requests />, '/admin/upload': <Upload />,
  '/m/tasks': <TaskList />, '/m/scan': <Scan />, '/m/journal': <MobileJournal />,
}

/** Интерфейс выбирается по роли пользователя: operator/admin — Desktop, keeper — Mobile */
export function ModuleRoutes() {
  const { user } = useAuth()
  const nav = useNav()
  const mobile = user.role === 'keeper'
  const routes = [
    ...nav.map((i) => <Route key={i.to} path={i.to} element={PAGES[i.to] ?? <Stub />} />),
    ...(mobile ? [
      <Route key="card" path="/m/tasks/:id" element={<TaskCard />} />,
      <Route key="result" path="/m/tasks/:id/result" element={<TaskResult />} />,
    ] : []),
  ]
  return (
    <Routes>
      <Route element={mobile ? <MobileLayout /> : <DesktopLayout />}>{routes}</Route>
      <Route path="*" element={<Navigate to={HOME[user.role]} replace />} />
    </Routes>
  )
}
