import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
export default function LoginForm({ onSuccess }) {
  const [login, setLogin] = useState(''),
    [password, setPassword] = useState('')
  const signIn = useAuthStore((s) => s.signIn)
  const error = useAuthStore((s) => s.error)
  const loading = useAuthStore((s) => s.loading)
  async function submit(e) {
    e.preventDefault()
    if (await signIn(login, password)) onSuccess?.()
  }
  return (
    <form className="login" onSubmit={submit}>
      <h1>Вход в трекер</h1>
      <label>
        Логин
        <input autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} />
      </label>
      <label>
        Пароль
        <input
          autoComplete="current-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={loading} className="primary">
        {loading ? 'Вход…' : 'Войти'}
      </button>
      <small>Учебная запись · demo / demo123</small>
    </form>
  )
}
