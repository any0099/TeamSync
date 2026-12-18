import { useEffect, useRef, useState } from 'react'
import { Classroom } from './Classroom'

import { prepareUpdate, tooLarge } from '../lib/uploads'
import { Session } from '../lib/session'

function message(status) {
  return (
    {
      401: 'Код входа недействителен.',
      409: 'Данные изменились в другом окне. Скопируйте свой текст, закройте форму и нажмите «Обновить данные».',
      403: 'Нет прав на это изменение.',
      413: tooLarge + ' Лимит описаний и истории группы — 4 МБ.',
      507: 'На сервере закончилось место. Освободите место и повторите отправку.',
      400: 'Сервер отклонил данные. Проверьте поля и вложения.',
    }[status] || 'Не удалось связаться с сервером.'
  )
}
export default function Shared({ Workspace }) {
  const [session, set] = useState(null)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const code = useRef('')
  const saving = useRef(false)
  const [newer, announce] = useState(false)
  async function login(token) {
    if (saving.current) return
    saving.current = true
    wait(true)
    code.current = token
    try {
      const result = await fetch('/api/state', {
        headers: { Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(20000),
      })
      if (!result.ok) throw Error(message(result.status))
      set(await result.json())
      warn('')
      announce(false)
    } catch (err) {
      warn(
        err.name === 'TimeoutError'
          ? 'Ответ сервера не получен. Проверьте соединение и обновите данные.'
          : err instanceof TypeError
            ? message()
            : err.message,
      )
    } finally {
      saving.current = false
      wait(false)
    }
  }
  useEffect(() => {
    if (!session) return
    const abort = new AbortController()
    const timer = setInterval(async () => {
      if (saving.current || newer) return
      try {
        const res = await fetch('/api/state', {
          method: 'HEAD',
          headers: { Authorization: 'Bearer ' + code.current },
          signal: abort.signal,
        })
        if (
          res.status === 200 &&
          res.headers.get('etag') !== String(session.revision) &&
          !saving.current &&
          !abort.signal.aborted
        )
          announce(true)
        if (res.status === 401) warn(message(401))
      } catch {}
    }, 5000)
    return () => {
      clearInterval(timer)
      abort.abort()
    }
  }, [session, newer])
  if (!session)
    return (
      <main className="sample">
        <div className="card block">
          <h1>TeamSync · Практикум</h1>
          <p className="note">Введите код участника или преподавателя из терминала сервера.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              login(new FormData(e.currentTarget).get('code').trim())
            }}
          >
            <label>
              Код входа
              <input required type="password" name="code" />
            </label>
            {error && (
              <p role="alert" className="late">
                {error}
              </p>
            )}
            <button disabled={busy} className="accent">
              {busy ? 'Вход…' : 'Войти'}
            </button>
          </form>
        </div>
      </main>
    )
  const { teams, school } = session.data
  async function update(list, nextSchool = school) {
    if (saving.current) return
    saving.current = true
    wait(true)
    warn('')
    try {
      const { body, data } = prepareUpdate(session.revision, { teams: list, school: nextSchool })
      const res = await fetch('/api/state', {
        method: 'PUT',
        signal: AbortSignal.timeout(120000),
        headers: { Authorization: 'Bearer ' + code.current },
        body,
      })
      if (res.status === 409) announce(true)
      if (!res.ok) throw Error(message(res.status))
      set({ ...session, data, revision: (await res.json()).revision })
      warn('')
      announce(false)
      return true
    } catch (err) {
      warn(
        err.name === 'TimeoutError'
          ? 'Ответ сервера не получен. Проверьте соединение и обновите данные.'
          : err instanceof TypeError
            ? message()
            : err.message,
      )
      return false
    } finally {
      saving.current = false
      wait(false)
    }
  }
  const teacher = session.role === 'teacher'
  return (
    <Session.Provider value={{ busy, error, token: code.current, clear: () => warn('') }}>
      <div className="between block card wrap noprint">
        <strong>TeamSync · {teacher ? 'Преподаватель' : 'Студент'}</strong>
        {error && (
          <span role="alert" className="late">
            {error}
          </span>
        )}
        {newer && <span>Есть изменения на сервере</span>}
        <button disabled={busy} className="plain" onClick={() => login(code.current)}>
          Обновить данные
        </button>
        <button
          disabled={busy}
          className="outline"
          onClick={() => {
            code.current = ''
            set(null)
            warn('')
          }}
        >
          Выйти
        </button>
      </div>
      {busy && <div className="saving">Сохранение…</div>}
      <div inert={busy}>
        {teacher ? (
          <main className="content">
            <Classroom
              teacher
              shared
              teams={teams}
              school={school}
              team={teams[0]}
              saveSchool={(changes) => update(teams, { ...school, ...changes })}
            />
          </main>
        ) : (
          <Workspace shared teams={teams} school={school} update={update} />
        )}
      </div>
    </Session.Provider>
  )
}
