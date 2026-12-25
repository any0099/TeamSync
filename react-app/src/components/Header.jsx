import { useAuthStore } from '../store/authStore'
export default function Header() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  return (
    <header className="row">
      <strong className="eyebrow">DevPoint</strong>
      {user && (
        <>
          <span>{user.name}</span>
          <button onClick={logout}>Выйти</button>
        </>
      )}
    </header>
  )
}
