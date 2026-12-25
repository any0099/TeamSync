import { useState } from 'react'
import {
  Trash2,
  UserPlus,
  Upload,
  ArrowUpRight,
  MessagesSquare,
  ClipboardCheck,
} from 'lucide-react'
import { Avatar, Modal } from '../components/Kit'
import { Attachment } from '../components/Forms'
import { Invite } from '../components/Invites'
import { projectUsers, reviewBy } from '../lib/project'
import { authors } from '../lib/education'
import { TaskRows } from './Overview'
import { uid } from '../data/team'

export function Library({ team, project, user, go, show, patch, guest }) {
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
  const projects = team.projects.filter((p) =>
    projectUsers(team, p.id).some((u) => u.id === user.id),
  )
  return (
    <>
      <div className="between heading">
        <div>
          <h1>{project ? 'Файлы проекта' : 'Файлы команды'}</h1>
          <p>
            Материалы проекта и вложения из обсуждений задач. Нажмите на имя файла для скачивания.
          </p>
        </div>
        {(!projectId || projects.some((p) => p.id === projectId)) && (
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
              <button
                className="plain"
                onClick={() => (t ? show('details', t.id) : go('board', p.id))}
              >
                {t ? 'Задача · ' + t.title : 'Проект · ' + p.name}
                <ArrowUpRight />
              </button>
              {f.entry == null && (!guest || f.by === user.id) && (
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

export function ProjectPeople({ team, project, user, canInvite, patch, guest, show }) {
  const roster = projectUsers(team, project.id)
  const others = team.users.filter((u) => !roster.includes(u))
  const [message, setMessage] = useState('')
  async function toggle(u, remove) {
    setMessage('')
    if (
      remove &&
      team.tasks.some(
        (t) => t.project === project.id && (authors(t).includes(u.id) || t.reviewer === u.id),
      )
    )
      return setMessage('Сначала переназначьте задачи и проверки этого участника.')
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
          <p>
            Состав определяет исполнителей и проверяющих. Просмотр материалов открыт всей команде.
          </p>
        </div>
      </div>
      {!guest && (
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
                {u.role} · Задач в проекте —{' '}
                {
                  team.tasks.filter((t) => t.project === project.id && authors(t).includes(u.id))
                    .length
                }
              </small>
            </div>
            {!guest && user.id !== u.id && roster.length > 1 && (
              <button className="plain" onClick={() => toggle(u, true)}>
                Убрать из проекта
              </button>
            )}
          </div>
        ))}
      </div>
      {!guest && !!others.length && (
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
  async function send(e) {
    e.preventDefault()
    const form = e.currentTarget
    const body = form.elements.message.value.trim()
    if (!body) return
    const item = {
      id: uid(),
      by: user.id,
      time: new Date().toISOString(),
      body,
      task: form.elements.task.value,
    }
    if (
      await patch({
        projects: team.projects.map((p) =>
          p.id === project.id ? { ...p, messages: [item, ...items] } : p,
        ),
      })
    )
      form.reset()
  }
  return (
    <div className="card block discussion">
      <h2>
        <MessagesSquare /> Обсуждение проекта
      </h2>
      {participating && (
        <form onSubmit={send}>
          <label>
            Сообщение
            <textarea
              name="message"
              required
              maxLength={2000}
              placeholder="Задайте вопрос или зафиксируйте решение команды"
            />
          </label>
          <div className="inline wrap">
            <select name="task" aria-label="Связать с задачей">
              <option value="">Весь проект</option>
              {team.tasks
                .filter((t) => t.project === project.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
            <button className="accent">Отправить</button>
          </div>
        </form>
      )}
      {!items.length && <p className="empty">Здесь будет переписка команды по проекту.</p>}
      {items.map((item) => {
        const t = team.tasks.find((t) => t.id === item.task && t.project === project.id)
        return (
          <article key={item.id}>
            <strong>{team.users.find((u) => u.id === item.by)?.name}</strong>{' '}
            <small>{new Date(item.time).toLocaleString('ru')}</small>
            <p>{item.body}</p>
            {t && (
              <button className="plain" onClick={() => show('details', t.id)}>
                {t.title} <ArrowUpRight />
              </button>
            )}
          </article>
        )
      })}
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
