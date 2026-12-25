import { Navigate, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import LoginForm from '../components/LoginForm'
export default function LoginPage() {
  const go = useNavigate()
  const user = useAuthStore((s) => s.user)
  return user ? (
    <Navigate to="/tasks" replace />
  ) : (
    <LoginForm onSuccess={() => go('/tasks', { replace: true })} />
  )
}
