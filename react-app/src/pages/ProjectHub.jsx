import { roleNames, roleOf } from '../lib/roles'
import { useState, useLayoutEffect, useRef } from 'react'
import {
  Trash2,
  UserPlus,
  Upload,
  ArrowUpRight,
  MessagesSquare,
  Send,
  ClipboardCheck,
} from 'lucide-react'
import { Avatar, Modal } from '../components/Kit'
import { Attachment } from '../components/Forms'
import { Invite } from '../components/Invites'
import { projectUsers, withoutMessage, reviewBy } from '../lib/project'
import { authors } from '../lib/education'
import { TaskRows } from './Overview'
import { uid } from '../data/team'

export function Library({ team, project, user, go, show, patch, manage }) {
  const [query, search] = useState('')
  const [filter, select] = useState('')
  const [kind, pick] = useState('')
  const [remove, setRemove] = useState(null)
  const projectId = project?.id || filter
  const files = team.files.filter(
    (f) =>
      (!projectId || f.project === projectId) &&
      (!kind || (kind === 'task') === !!f.task) &&
      [
        f.file.name,
        team.tasks.find((t) => t.id === f.task)?.title,
        team.users.find((u) => u.id === f.by)?.name,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const projects = team.projects.filter(
    (p) => !p.finish && projectUsers(team, p.id).some((u) => u.id === user.id),
  )
  return (
    <>
      <div className="between heading">
        <div>
          <h1>{project ? 'Файлы проекта' : 'Файлы команды'}</h1>
        </div>
        {(projects.length > 0 || manage) &&
          (!projectId || projects.some((p) => p.id === projectId)) && (
            <button
              className="accent"
              onClick={() =>
                projects.length ? show('files', projectId || projects[0].id) : show('project')
              }
            >
              <Upload />
              {projects.length ? 'Загрузить файлы' : 'Новый проект'}
            </button>
          )}
      </div>
      {(!project || team.files.some((f) => f.project === project.id)) && (
        <div className="toolbar">
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            aria-label="Поиск файлов"
            placeholder="Файл, задача или автор"
          />
          {!project && (
            <select aria-label="Проект" value={filter} onChange={(e) => select(e.target.value)}>
              <option value="">Все проекты</option>
              {team.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <select aria-label="Источник" value={kind} onChange={(e) => pick(e.target.value)}>
            <option value="">Все материалы</option>
            <option value="project">Файлы проекта</option>
            <option value="task">Вложения задач</option>
          </select>
        </div>
      )}
      <section className="card list">
        {!files.length && (
          <p className="empty">
            {query || kind ? 'Нет совпадений' : 'Загрузите материалы или прикрепите файл к задаче.'}
          </p>
        )}
        {files.map((f) => {
          const t = team.tasks.find((t) => t.id === f.task)
          const p = team.projects.find((p) => p.id === f.project)
          return (
            <div key={f.id} className="libraryRow">
              <div>
                <Attachment item={f} />
                <small>
                  {team.users.find((u) => u.id === f.by)?.name} ·{' '}
                  {Math.max(1, Math.ceil(f.file.size / 1024))} КБ
                  {f.created ? ' · ' + new Date(f.created).toLocaleDateString('ru') : ''}
                </small>
              </div>
              {(t || !project) && (
                <button
                  className="plain"
                  onClick={() => (t ? show('details', t.id) : go('board', p.id))}
                >
                  {t ? 'Задача · ' + t.title : 'Проект · ' + p.name}
                  <ArrowUpRight />
                </button>
              )}
              {!p.finish && f.entry == null && (manage || f.by === user.id) && (
                <button
                  className="icon"
                  aria-label={'Удалить файл ' + f.file.name}
                  onClick={() => setRemove(f)}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          )
        })}
      </section>
      {remove && (
        <Modal title="Удалить файл?" close={() => setRemove(null)}>
          <p>«{remove.file.name}» исчезнет из проекта. Копии в отправленных работах сохранятся.</p>
          <div className="inline">
            <button className="outline" onClick={() => setRemove(null)}>
              Отмена
            </button>
            <button
              className="danger"
              onClick={async () => {
                if (await patch({ files: team.files.filter((x) => x.id !== remove.id) }))
                  setRemove(null)
              }}
            >
              Удалить
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function ProjectPeople({ team, project, user, canInvite, patch, leader, manage, show, go }) {
  const roster = projectUsers(team, project.id)
  const others = team.users.filter((u) => !roster.includes(u))
  const [message, setMessage] = useState('')
  async function toggle(u, remove) {
    setMessage('')
    if (remove && team.tasks.some((t) => t.project === project.id && authors(t).includes(u.id)))
      return setMessage('Сначала переназначьте задачи этого участника.')
    if (
      remove &&
      team.tasks.some(
        (t) => t.project === project.id && t.status === 2 && reviewBy(team, t)?.id === u.id,
      )
    )
      return setMessage('Сначала завершите проверку задач этого участника.')
    const members = remove ? roster.filter((x) => x !== u) : [...roster, u]
    await patch({
      projects: team.projects.map((p) =>
        p.id === project.id ? { ...p, members: members.map((x) => x.id) } : p,
      ),
    })
  }
  return (
    <>
      <div className="between heading">
        <div>
          <h2>Команда проекта</h2>
        </div>
        {leader && (
          <button className="outline" onClick={() => go('people')}>
            Управление ролями
          </button>
        )}
      </div>
      {leader && (
        <div className="card block invitePanel">
          {canInvite ? (
            <Invite team={team} project={project.id} />
          ) : (
            <button className="plain" onClick={() => show('person')}>
              Добавить участника команды
            </button>
          )}
        </div>
      )}
      {message && (
        <p role="alert" className="late">
          {message}
        </p>
      )}
      <div className="card list">
        {roster.map((u) => (
          <div key={u.id} className="entry">
            <Avatar user={u} />
            <div>
              <strong>
                {u.name}
                {user.id === u.id ? ' · Вы' : ''}
              </strong>
              <small>
                {roleNames[roleOf(team, u.id)]} · {u.role} · Задач в проекте —{' '}
                {
                  team.tasks.filter((t) => t.project === project.id && authors(t).includes(u.id))
                    .length
                }
              </small>
            </div>
            {manage && user.id !== u.id && roster.length > 1 && (
              <button className="plain" onClick={() => toggle(u, true)}>
                Убрать из проекта
              </button>
            )}
          </div>
        ))}
      </div>
      {manage && !!others.length && (
        <>
          <h2 className="sectionTitle">Добавить из команды</h2>
          <div className="card list">
            {others.map((u) => (
              <button key={u.id} className="entry" onClick={() => toggle(u, false)}>
                <Avatar user={u} />
                <div>
                  {u.name}
                  <small>{u.role}</small>
                </div>
                <UserPlus />
                Добавить
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

export function Thread({ project, team, user, patch, show, participating }) {
  const items = project.messages || []
  const editor = useRef(null)
  const feed = useRef(null)
  const last = useRef(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const tasks = team.tasks.filter((t) => t.project === project.id)
  useLayoutEffect(() => {
    const el = feed.current
    const newest = items[0]
    if (
      !last.current ||
      newest?.by === user.id ||
      el.scrollHeight - el.scrollTop - el.clientHeight < 140
    )
      el.scrollTop = el.scrollHeight
    last.current = newest?.id
  }, [items[0]?.id, user.id])
  useLayoutEffect(() => {
    const field = editor.current
    if (!field) return
    function resize() {
      field.style.height = 'auto'
      field.style.height = field.scrollHeight + 'px'
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [draft, participating])
  async function send(e) {
    e.preventDefault()
    const form = e.currentTarget
    const body = draft.trim()
    if (!body || busy) return
    const item = {
      id: uid(),
      by: user.id,
      time: new Date().toISOString(),
      body,
      task: form.elements.task?.value || '',
    }
    setBusy(true)
    try {
      if (
        await patch({
          projects: team.projects.map((p) =>
            p.id === project.id ? { ...p, messages: [item, ...items] } : p,
          ),
        })
      ) {
        setDraft('')
        form.elements.message.style.height = ''
        form.elements.message.focus()
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="card discussion">
      <div className="chatFeed" ref={feed} role="log" aria-label="Обсуждение проекта">
        {!items.length && (
          <div className="chatEmpty">
            <MessagesSquare />
            <strong>Начните обсуждение</strong>
            <span>
              {participating
                ? 'Напишите команде или выберите задачу для обсуждения.'
                : 'Сообщений пока нет.'}
            </span>
          </div>
        )}
        {[...items].reverse().map((item) => {
          const t = tasks.find((t) => t.id === item.task)
          const author = team.users.find((u) => u.id === item.by)
          const own = item.by === user.id
          const date = new Date(item.time)
          return (
            <article key={item.id} className={own ? 'own' : ''}>
              {author && !own && <Avatar user={author} />}
              <div className="bubble">
                <div className="chatBy">
                  <strong>{own ? 'Вы' : author?.name}</strong>
                  <time dateTime={item.time} title={date.toLocaleString('ru')}>
                    {date.toLocaleDateString() === new Date().toLocaleDateString()
                      ? ''
                      : date.toLocaleDateString('ru') + ' '}
                    {date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                  </time>
                  {own && participating && (
                    <button
                      className="chatDelete"
                      title="Удалить сообщение"
                      aria-label="Удалить сообщение"
                      onClick={() =>
                        window.confirm('Удалить сообщение из обсуждения?') &&
                        patch({ projects: withoutMessage(team, project.id, item.id) })
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
                {t && (
                  <button className="chatTask" onClick={() => show('details', t.id)}>
                    {t.title}
                    <ArrowUpRight />
                  </button>
                )}
                <p>{item.body}</p>
              </div>
            </article>
          )
        })}
      </div>
      {participating && (
        <form onSubmit={send} className="chatForm">
          {tasks.length > 0 && (
            <select name="task" aria-label="Связать с задачей" disabled={busy}>
              <option value="">Общий чат проекта</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          )}
          <div className="chatLine">
            <textarea
              ref={editor}
              name="message"
              aria-label="Сообщение"
              rows={1}
              required
              maxLength={2000}
              placeholder="Напишите сообщение…"
              value={draft}
              readOnly={busy}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  !window.matchMedia('(pointer: coarse)').matches
                ) {
                  e.preventDefault()
                  e.currentTarget.form.requestSubmit()
                }
              }}
            />
            <button
              className="accent"
              disabled={busy || !draft.trim()}
              aria-label="Отправить"
              title="Отправить"
            >
              <Send />
              <span>Отправить</span>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export function ReviewQueue({ team, user, show }) {
  const pending = team.tasks.filter((t) => t.status === 2 && reviewBy(team, t)?.id === user.id)
  if (!pending.length) return null
  return (
    <section className="card list reviewQueue">
      <h2>
        <ClipboardCheck /> Ждут вашей проверки · {pending.length}
      </h2>
      <TaskRows tasks={pending} team={team} show={show} />
    </section>
  )
}
