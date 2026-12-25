import HomePage from './pages/HomePage'
import Header from './components/Header'
import LoginForm from './components/LoginForm'
import { useAuthStore } from './store/authStore'
export default function App() {
  const user = useAuthStore((s) => s.user)
  return (
    <main className="sample panel">
      <Header />
      {user ? <HomePage /> : <LoginForm />}
    </main>
  )
}
