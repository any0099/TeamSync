import { Theme, presetGpnDefault } from '@consta/uikit/Theme'
import { Routes, Route, Navigate } from 'react-router-dom'
import TasksPage from './pages/TasksPage'
import TaskPage from './pages/TaskPage'
import LoginPage from './pages/LoginPage'
import NotFound from './pages/NotFound'
import ProtectedRoute from './components/ProtectedRoute'
import Header from './components/Header'

export default function App() {
  return (
    <Theme preset={presetGpnDefault}>
      <main className="sample panel">
        <Header />
        <Routes>
          <Route path="/" element={<Navigate to="/tasks" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/tasks/:id" element={<TaskPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </Theme>
  )
}
