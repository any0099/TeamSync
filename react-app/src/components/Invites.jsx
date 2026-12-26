import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Link2, Copy, Check } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { useWorkspaceStore } from '../store/workspaceStore'
import { invitation, inviteMember, memberships, switchSpace } from '../services/api'
import Welcome from '../pages/Welcome'

export function Invite({ team, project, teacher = false, person }) {
  const token = useWorkspaceStore((s) => s.account?.token)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const field = useRef(null)
  useEffect(() => {
    if (!code) return
    let live = true
    const check = () =>
      invitation(token, 'preview', code).catch((e) => {
        if (live && e.status === 410) {
          setCode('')
          setMessage(
            'Ссылка использована или недействительна. Для следующего участника создайте новую.',
          )
        }
      })
    const timer = setInterval(check, 5000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [code, token])
  const url = location.origin + '/join#' + code
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  async function change() {
    setBusy(true)
    setMessage('')
    try {
      if (code) {
        await invitation(token, 'cancel', code)
        setCode('')
      } else {
        const result = await inviteMember(token, team.id, { project, teacher, person })
        setCode(result.code)
      }
    } catch (e) {
      setMessage(e.message)
      setCode('')
    } finally {
      setBusy(false)
    }
  }
  async function copy() {
    field.current.select()
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Ссылка скопирована')
    } catch {
      setMessage(
        document.execCommand?.('copy')
          ? 'Ссылка скопирована'
          : 'Скопируйте выделенную ссылку вручную.',
      )
    }
  }
  return (
    <div className="inviteBox">
      {!code ? (
        <button type="button" className="plain inline" disabled={busy} onClick={change}>
          <Link2 />
          {teacher
            ? 'Пригласить преподавателя'
            : person
              ? 'Подключить аккаунт по ссылке'
              : 'Пригласить по ссылке'}
        </button>
      ) : (
        <>
          <small>
            {teacher
              ? 'Преподаватель увидит все учебные проекты команды и их материалы.'
              : person
                ? 'Отправьте ссылку только владельцу этого профиля. Ему будут доступны задачи и файлы команды.'
                : 'Доступ ко всем проектам команды «' + team.name + '».'}{' '}
            Ссылка для одного человека действует сутки или до остановки сервера.
          </small>
          {local && (
            <small>
              Локальный запуск. Откройте ссылку в приватном окне на этом компьютере. Для другого
              устройства нужен общий адрес сервера.
            </small>
          )}
          <div className="inline">
            <input
              aria-label="Ссылка на приглашение"
              ref={field}
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              className="outline"
              aria-label="Копировать ссылку"
              title="Копировать ссылку"
              onClick={copy}
            >
              <Copy size={17} />
            </button>
          </div>
          <button type="button" className="plain" disabled={busy} onClick={change}>
            Отозвать ссылку
          </button>
        </>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  )
}

export function Join() {
  const code = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [mode, setMode] = useState('signup')
  const [teacher, setTeacher] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    setError('')
    setName('')
    if (user?.remote)
      invitation(user.token, 'preview', code)
        .then((result) => {
          if (live) {
            setName(result.name)
            setTeacher(result.teacher)
          }
        })
        .catch((e) => {
          if (live) setError(e.message)
        })
    return () => {
      live = false
    }
  }, [user, code])
  async function accept(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await invitation(user.token, 'accept', code)
      navigate('/overview', { replace: true })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  if (!user) return <Welcome mode={mode} inviteMode={setMode} />
  return (
    <div className="welcome">
      <main className="guestAuth">
        <form onSubmit={accept}>
          <h1>{name || 'Приглашение в команду'}</h1>
          {user.remote ? (
            <p>
              Вы вошли как {user.name}.{' '}
              {teacher
                ? 'Вас приглашают проверять работы команды как преподавателя.'
                : 'Вы сможете работать над общими задачами и файлами.'}
            </p>
          ) : (
            <p>Для участия войдите в аккаунт на сервере TeamSync.</p>
          )}
          {error && <p role="alert">{error}</p>}
          {name && (
            <button className="guestPrimary" type="submit" disabled={busy}>
              {teacher ? 'Открыть кабинет преподавателя' : 'Вступить в команду'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              logout()
              setMode('login')
            }}
          >
            Войти в другой аккаунт
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => navigate('/overview', { replace: true })}
          >
            Отмена
          </button>
        </form>
      </main>
    </div>
  )
}

export function JoinedTeams({ guest }) {
  const token = useWorkspaceStore((s) => s.account?.token)
  const [list, setList] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    memberships(token)
      .then(setList)
      .catch((e) => setError(e.message))
  }, [token])
  async function select(person) {
    try {
      await switchSpace(token, person)
      window.location.replace('/overview')
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <>
      {guest && (
        <button className="entry" onClick={() => select(null)}>
          Мои команды
        </button>
      )}
      {list.length > 0 && <p className="note">По приглашению</p>}
      {list.map((t) => (
        <button className="entry" key={t.id} disabled={guest === t.id} onClick={() => select(t.id)}>
          {t.name}
          {guest === t.id && <Check />}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
