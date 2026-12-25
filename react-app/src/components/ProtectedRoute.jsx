import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useTasksStore } from '../store/tasksStore'
export default function ProtectedRoute() {
  const user = useAuthStore((s) => s.user)
  const load = useTasksStore((s) => s.loadTasks)
  const loading = useTasksStore((s) => s.loading)
  const error = useTasksStore((s) => s.error)
  const hasData = useTasksStore((s) => s.tasks.length > 0)
  useEffect(() => {
    if (user) load()
  }, [user, load])
  if (!user) return <Navigate to="/login" replace />
  if (loading) return <p role="status">Загрузка задач…</p>
  return (
    <>
      {error && (
        <div role="alert">
          {error} <button onClick={load}>Повторить</button>
        </div>
      )}
      {(!error || hasData) && <Outlet />}
    </>
  )
}
