import { useState } from 'react'
import { UsersRound, Check, X } from 'lucide-react'
import { Add, Modal } from '../components/Kit'
import { uid } from '../data/team'

export function Recruit({ team, teams, school, saveSchool, user }) {
  const [dialog, set] = useState(null)
  const [query, filter] = useState('')
  const [mine, tab] = useState(false)
  const [error, warn] = useState('')
  const posts = school.posts
  const group = (p) => teams.find((t) => t.id === p.team)
  const visible = posts.filter(
    (p) =>
      (mine ? p.team === team.id : !p.closed) &&
      [group(p).name, p.role, p.skills, p.text]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  async function save(p, list = teams) {
    if (
      !(await saveSchool(
        {
          posts: posts.some((x) => x.id === p.id)
            ? posts.map((x) => (x.id === p.id ? p : x))
            : [p, ...posts],
        },
        list,
      ))
    )
      return false
    set(null)
    warn('')
    return true
  }
  async function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (!(data.text ?? data.message).trim()) return warn('Заполните описание.')
    if (dialog === 'new') {
      if (
        !(await save({
          ...data,
          role: data.role.trim(),
          team: team.id,
          id: uid(),
          applications: [],
        }))
      )
        return
      tab(true)
      filter('')
    } else {
      const name = data.name.trim()
      if (
        [...group(dialog).users, ...dialog.applications.filter((a) => a.status !== 'Отказ')].some(
          (a) => a.name.toLowerCase() === name.toLowerCase(),
        )
      )
        return warn('Такое имя уже есть в команде или в заявках.')
      save({
        ...dialog,
        applications: [
          ...dialog.applications,
          { ...data, name, id: uid(), status: 'Ожидает', from: team.id, author: user.id },
        ],
      })
    }
  }
  function review(post, app, accept) {
    const member = { id: uid(), name: app.name, role: post.role }
    const list = accept
      ? teams.map((t) => (t.id === post.team ? { ...t, users: [...t.users, member] } : t))
      : teams
    save(
      {
        ...post,
        closed: accept || post.closed,
        applications: post.applications.map((a) =>
          a.id === app.id ? { ...a, status: accept ? 'Принято' : 'Отказ' } : a,
        ),
      },
      list,
    )
  }
  return (
    <>
      <div className="between heading">
        <div>
          <h1>Поиск команды</h1>
          <p>Объявления и отклики в этом рабочем пространстве</p>
        </div>
        <Add onClick={() => set('new')}>Открыть набор</Add>
      </div>
      <div className="toolbar">
        <button className="outline" aria-pressed={!mine} onClick={() => tab(false)}>
          Открытые места
        </button>
        <button className="outline" aria-pressed={mine} onClick={() => tab(true)}>
          Набор · {team.name}
        </button>
        <input
          type="search"
          aria-label="Поиск по навыкам"
          placeholder="Роль, команда или навык"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      {visible.map((p) => (
        <section className="card block job" key={p.id}>
          <div className="between wrap">
            <b className="inline">
              <UsersRound />
              {group(p).name}
            </b>
            <span className={'badge ' + (p.closed ? 's0' : 's3')}>
              {p.closed ? 'Набор закрыт' : 'Открыто место'}
            </span>
          </div>
          <h2>{p.role}</h2>
          <p>{p.text}</p>
          <div className="inline wrap">
            {p.skills
              .split(',')
              .filter((s) => s.trim())
              .map((s, i) => (
                <span className="badge s1" key={i}>
                  {s.trim()}
                </span>
              ))}
          </div>
          {!mine && (
            <div>
              <button className="accent" onClick={() => set(p)}>
                Откликнуться
              </button>
            </div>
          )}
          {mine && (
            <>
              <div className="between">
                <b>Отклики · {p.applications.length}</b>
                <button className="plain" onClick={() => save({ ...p, closed: !p.closed })}>
                  {p.closed ? 'Открыть снова' : 'Закрыть набор'}
                </button>
              </div>
              {p.applications.map((a) => (
                <div key={a.id} className="response">
                  <strong>{a.name}</strong>
                  <p>{a.message}</p>
                  {a.status === 'Ожидает' && !p.closed ? (
                    <div className="inline wrap">
                      <button className="outline" onClick={() => review(p, a, true)}>
                        <Check />
                        Принять в команду
                      </button>
                      <button className="danger" onClick={() => review(p, a, false)}>
                        <X />
                        Отклонить
                      </button>
                    </div>
                  ) : (
                    <small>{a.status}</small>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      ))}
      {!visible.length && (
        <div className="card empty">
          <h2>{query ? 'Ничего не найдено' : 'Здесь пока нет объявлений'}</h2>
          <p>Откройте набор, укажите роль и нужные навыки.</p>
        </div>
      )}
      {!mine &&
        posts.flatMap((p) =>
          p.applications
            .filter((a) => a.from === team.id && a.author === user.id)
            .map((a) => (
              <div className="block card between" key={a.id}>
                <span>
                  {a.name} · {p.role} · {group(p).name}
                </span>
                <b>{a.status}</b>
              </div>
            )),
        )}
      {dialog && (
        <Modal
          title={dialog === 'new' ? 'Набор в ' + team.name : 'Отклик · ' + dialog.role}
          close={() => {
            set(null)
            warn('')
          }}
        >
          <form onSubmit={submit}>
            {dialog === 'new' ? (
              <>
                <label>
                  Кого ищете
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength="70"
                    name="role"
                    placeholder="Например, UI-дизайнер"
                  />
                </label>
                <label>
                  Навыки через запятую
                  <input
                    required
                    pattern=".*\S.*"
                    name="skills"
                    maxLength="180"
                    placeholder="Figma, прототипирование"
                  />
                </label>
                <label>
                  Задачи и условия
                  <textarea required name="text" maxLength="1000" />
                </label>
                <p>
                  Один отклик можно принять сразу. После этого набор закроется. Для следующего места
                  его можно открыть снова.
                </p>
                <button className="accent">Разместить объявление</button>
              </>
            ) : (
              <>
                <label>
                  Имя кандидата
                  <input
                    name="name"
                    required
                    pattern=".*\S.*"
                    maxLength="70"
                    defaultValue={dialog.team === team.id ? '' : user.name}
                  />
                </label>
                <label>
                  Навыки и мотивация
                  <textarea name="message" maxLength="1000" required />
                </label>
                <button className="accent">Отправить отклик</button>
              </>
            )}
            {error && (
              <p role="alert" className="late">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </>
  )
}
