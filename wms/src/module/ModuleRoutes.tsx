import { Navigate, Route, Routes } from 'react-router-dom'
import { HOME } from '../config/nav'
import { useAuth, useNav } from './hooks'
import DesktopLayout from '../layouts/DesktopLayout'
import MobileLayout from '../layouts/MobileLayout'
import Stub from '../pages/Stub'
import Overview from '../pages/Overview'
import Tasks from '../pages/Tasks'
import MapPage from '../pages/MapPage'
import Journal from '../pages/Journal'
import TaskList from '../pages/m/TaskList'
import TaskCard from '../pages/m/TaskCard'
import TaskResult from '../pages/m/TaskResult'
import Scan from '../pages/m/Scan'
import Voice from '../pages/m/Voice'
import MobileJournal from '../pages/m/Journal'
import DbPage from '../pages/admin/Db'
import Requests from '../pages/admin/Requests'
import Upload from '../pages/admin/Upload'
import { FEATURES } from '../features'
import { featurePages } from '../features/registry'

const PAGES: Record<string, JSX.Element> = {
  ...featurePages(FEATURES),
  '/': <Overview />, '/tasks': <Tasks />, '/map': <MapPage />, '/journal': <Journal />,
  '/admin/db': <DbPage />, '/admin/requests': <Requests />, '/admin/upload': <Upload />,
  '/m/tasks': <TaskList />, '/m/scan': <Scan />, '/m/voice': <Voice />, '/m/journal': <MobileJournal />,
}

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
