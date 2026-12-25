import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
export default function Header() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  return (
    <header className="row">
      <strong className="eyebrow">DevPoint</strong>
      {user && (
        <>
          <span>{user.name}</span>
          <button
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
          >
            Выйти
          </button>
        </>
      )}
    </header>
  )
}
