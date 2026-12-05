import { Navigate, useParams } from 'react-router-dom'

// ВРЕМЕННАЯ версия: карточка задания сразу открывает экран сканирования в режиме задания.
export default function TaskCard() {
  const { id } = useParams()
  return <Navigate to={`/m/scan?task=${id}`} replace />
}
