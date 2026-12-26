import { useState } from 'react'
import { ArrowUpRight, Link2, Trash2, CheckCircle2, Undo2 } from 'lucide-react'
import { day, uid, dateLabel } from '../data/team'
import { authors } from '../lib/education'
import { projectUsers, webAddress } from '../lib/project'
import { Avatar, Modal } from '../components/Kit'
import { TaskRows } from './Overview'

export function ProjectFinish({ project, team, user, leader, patch, show, dialog, open }) {
  const [error, warn] = useState('')
  const remaining = team.tasks.filter((t) => t.project === project.id && t.status !== 3)
  const finish = project.finish
  const label = finish ? 'Вернуть в работу' : 'Завершить проект'
  async function save(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const url = f.get('url')?.trim()
    const summary = f.get('summary')?.trim()
    if (!finish && !summary) return warn('Опишите, что получилось.')
    if (url && !webAddress(url)) return warn('Укажите ссылку с https:// или http:// без пароля.')
    const result = finish ? undefined : { date: day(), by: user.id, summary, url }
    if (
      await patch({
        projects: team.projects.map((p) => (p.id === project.id ? { ...p, finish: result } : p)),
      })
    )
      open(false)
  }
  return (
    <>
      {leader && dialog && (
        <Modal title={label} close={() => open(false)}>
          {remaining.length ? (
            <>
              <p>
                Осталось закрыть задач — {remaining.length}. Проверьте результаты перед завершением
                проекта.
              </p>
              <div className="list">
                <TaskRows
                  team={team}
                  tasks={remaining}
                  show={(...args) => {
                    open(false)
                    show(...args)
                  }}
                />
              </div>
            </>
          ) : (
            <form onSubmit={save}>
              {finish ? (
                <p>
                  Задачи, материалы и обсуждения снова станут доступны для изменений. Текущая
                  итоговая запись будет снята.
                </p>
              ) : (
                <>
                  <p>
                    Проект перейдёт в завершённые. Задачи, обсуждения и материалы сохранятся для
                    просмотра.
                  </p>
                  <label>
                    Итог проекта
                    <textarea
                      name="summary"
                      maxLength={2000}
                      required
                      placeholder="Что сделала команда и где посмотреть результат"
                    />
                  </label>
                  <label>
                    Ссылка на результат (необязательно)
                    <input type="url" name="url" maxLength={2048} placeholder="https://" />
                  </label>
                </>
              )}
              {error && (
                <span className="late" role="alert">
                  {error}
                </span>
              )}
              <button className="accent">{label}</button>
            </form>
          )}
        </Modal>
      )}
    </>
  )
}

export function FinishNote({ team, project }) {
  const f = project.finish
  return (
    <section className="card block finished">
      <strong>
        Проект завершён · {dateLabel(f.date)} · {team.users.find((u) => u.id === f.by)?.name}
      </strong>
      <p>{f.summary}</p>
      {f.url && webAddress(f.url) && (
        <a target="_blank" rel="noreferrer" href={f.url}>
          Открыть результат ↗
        </a>
      )}
    </section>
  )
}

export default function ProjectSummary({ team, project, manage, patch, show }) {
  const [adding, set] = useState(false)
  const [error, warn] = useState('')
  const tasks = team.tasks.filter((t) => t.project === project.id)
  const links = project.links || []
  const active = tasks
    .filter((t) => t.status !== 3)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || b.priority - a.priority)
  const canEdit = manage && !project.finish
  const save = (links) =>
    patch({ projects: team.projects.map((p) => (p.id === project.id ? { ...p, links } : p)) })
  async function add(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const name = f.get('name').trim(),
      url = f.get('url').trim()
    if (!name || !webAddress(url))
      return warn('Введите название и адрес с https:// или http:// без пароля.')
    if (links.some((l) => new URL(l.url).href === new URL(url).href))
      return warn('Такая ссылка уже добавлена.')
    if (await save([...links, { id: uid(), name, url }])) set(false)
  }
  return (
    <div className="summaryGrid">
      {project.description && <p className="projectIntro">{project.description}</p>}
      <section className="card list">
        <h2>
          {project.finish ? 'Выполненные задачи' : 'Ближайшие задачи'} ·{' '}
          {project.finish ? tasks.length : active.length}
        </h2>
        {active.length || project.finish ? (
          <TaskRows tasks={project.finish ? tasks : active} show={show} team={team} />
        ) : (
          <p className="empty">Открытых задач нет</p>
        )}
      </section>
      <div>
        <section className="card list">
          <div className="between wrap">
            <h2>Ссылки проекта</h2>
            {canEdit && links.length < 60 && (
              <button
                className="plain"
                onClick={() => {
                  set(true)
                  warn('')
                }}
              >
                <Link2 />
                Добавить ссылку
              </button>
            )}
          </div>
          {!links.length && (
            <p className="empty">Здесь можно закрепить макет, репозиторий и документы.</p>
          )}
          {links
            .filter((l) => webAddress(l.url))
            .map((l) => (
              <div key={l.id} className="entry">
                <div>
                  <a href={l.url} target="_blank" rel="noreferrer">
                    {l.name} <ArrowUpRight size={14} />
                  </a>
                  <small>{new URL(l.url).hostname}</small>
                </div>
                {canEdit && (
                  <button
                    className="icon"
                    aria-label={'Удалить ссылку ' + l.name}
                    onClick={() => save(links.filter((x) => x.id !== l.id))}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
        </section>
        <section className="card list">
          <h2>Загрузка команды</h2>
          {projectUsers(team, project.id).map((u) => {
            const list = tasks.filter((t) => authors(t).includes(u.id))
            const left = list.filter((t) => t.status !== 3)
            const late = left.filter((t) => t.due && t.due < day()).length
            return (
              <div key={u.id} className="entry">
                <Avatar user={u} />
                <div>
                  <strong>{u.name}</strong>
                  <small>
                    {u.role} · Открыто {left.length} из {list.length}
                  </small>
                </div>
                {late > 0 && <span className="late">Просрочено · {late}</span>}
              </div>
            )
          })}
        </section>
      </div>
      {adding && (
        <Modal title="Ссылка проекта" close={() => set(false)}>
          <form onSubmit={add}>
            <label>
              Название
              <input name="name" required maxLength={100} placeholder="Макет в Figma" />
            </label>
            <label>
              Адрес
              <input name="url" type="url" required maxLength={2048} placeholder="https://" />
            </label>
            {error && (
              <span role="alert" className="late">
                {error}
              </span>
            )}
            <button className="accent">Закрепить</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
