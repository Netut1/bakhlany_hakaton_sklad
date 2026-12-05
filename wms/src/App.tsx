import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth } from './store/app'
import { HOME, NAV, type Role } from './config/nav'
import { ToastHost } from './components/ui'
import DesktopLayout from './layouts/DesktopLayout'
import MobileLayout from './layouts/MobileLayout'
import Login from './pages/Login'
import Stub from './pages/Stub'
import Overview from './pages/Overview'
import Tasks from './pages/Tasks'
import Stock from './pages/Stock'
import MapPage from './pages/MapPage'
import Journal from './pages/Journal'
import Products from './pages/Products'
import TaskList from './pages/m/TaskList'
import TaskCard from './pages/m/TaskCard'
import TaskResult from './pages/m/TaskResult'
import Scan from './pages/m/Scan'
import DbPage from './pages/admin/Db'
import Requests from './pages/admin/Requests'
import Upload from './pages/admin/Upload'

const PAGES: Record<string, JSX.Element> = {
  '/': <Overview />, '/tasks': <Tasks />, '/stock': <Stock />, '/map': <MapPage />, '/journal': <Journal />, '/products': <Products />,
  '/admin/db': <DbPage />, '/admin/requests': <Requests />, '/admin/upload': <Upload />,
  '/m/tasks': <TaskList />, '/m/scan': <Scan />,
}

// route-guard: пускает только указанные роли
function Guard({ roles }: { roles: Role[] }) {
  const user = useAuth((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />
  return <Outlet />
}

const routes = (role: Role) => NAV[role].map((i) => (
  <Route key={i.to} path={i.to} element={PAGES[i.to] ?? <Stub />} />
))

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* admin и operator — DesktopLayout */}
        <Route element={<Guard roles={['operator']} />}>
          <Route element={<DesktopLayout />}>{routes('operator')}</Route>
        </Route>
        <Route element={<Guard roles={['admin']} />}>
          <Route element={<DesktopLayout />}>{routes('admin')}</Route>
        </Route>
        {/* keeper — MobileLayout */}
        <Route element={<Guard roles={['keeper']} />}>
          <Route element={<MobileLayout />}>
            {routes('keeper')}
            <Route path="/m/tasks/:id" element={<TaskCard />} />
            <Route path="/m/tasks/:id/result" element={<TaskResult />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <ToastHost />
    </>
  )
}
