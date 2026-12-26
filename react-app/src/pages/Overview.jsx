import { authors } from '../lib/education'
import { useState } from 'react'
import { ArrowRight, Layers, ClipboardCheck, Clock3, CheckCheck, ChevronRight } from 'lucide-react'
import { Add, Avatar, ProjectCard, Badge, Due, Dot } from '../components/Kit'
import { stages, priorities } from '../data/team'

export function TaskRows({ tasks, team, show, withOwner }) {
  if (!tasks.length) return <p className="empty">Задач пока нет</p>
  return tasks.map((t) => {
    const project = team.projects.find((p) => p.id === t.project)
    return (
      <button className="taskRow" key={t.id} onClick={() => show('details', t.id)}>
        <div>
          <strong>{t.title}</strong>
          <small>
            <Dot color={project.color} />
            {withOwner
              ? team.users.find((u) => u.id === t.owner)?.name +
                ' · ' +
                priorities[t.priority] +
                ' приоритет'
              : project.name}
          </small>
        </div>
        <Badge status={t.status} />
        <Due task={t} />
        <ChevronRight />
      </button>
    )
  })
}

export function MyTasks({ team, user, show, hasProject }) {
  const [filter, set] = useState(-1)
  const mine = team.tasks.filter((t) => authors(t).includes(user.id))
  return (
    <>
      <div className="between heading">
        <h1>Мои задачи</h1>
        {hasProject && <Add onClick={() => show('task')}>Новая задача</Add>}
      </div>
      <div className="toolbar">
        {['Все', ...stages].map((s, i) => (
          <button
            className="outline"
            aria-pressed={filter === i - 1}
            key={s}
            onClick={() => set(i - 1)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="card list">
        <TaskRows
          team={team}
          tasks={mine.filter((t) => filter === -1 || t.status === filter)}
          show={show}
        />
      </div>
    </>
  )
}
export function Projects({ team, show, go, manage, preview = false }) {
  const [finished, select] = useState(false)
  const active = team.projects.filter((p) => !p.finish)
  const closed = team.projects.filter((p) => p.finish)
  const items = preview ? active.slice(0, 3) : finished ? closed : active
  return (
    <>
      {preview ? (
        <div className="between sectionTitle">
          <h2>Проекты команды</h2>
          {active.length > 3 && (
            <button className="plain" onClick={() => go('projects')}>
              Все проекты
              <ArrowRight />
            </button>
          )}
        </div>
      ) : (
        <div className="between heading">
          <h1>Проекты</h1>
          {manage && <Add onClick={() => show('project')}>Новый проект</Add>}
        </div>
      )}
      {!preview && (closed.length > 0 || finished) && (
        <div className="toolbar">
          <button className="outline" aria-pressed={!finished} onClick={() => select(false)}>
            В работе · {active.length}
          </button>
          <button className="outline" aria-pressed={finished} onClick={() => select(true)}>
            Завершённые · {closed.length}
          </button>
        </div>
      )}
      <div className="projects">
        {items.map((p) => (
          <ProjectCard
            key={p.id}
            project={p}
            tasks={team.tasks.filter((t) => t.project === p.id)}
            open={() => go('board', p.id)}
          />
        ))}
      </div>
      {!items.length && (
        <div className="card empty">
          {finished ? (
            'Завершённых проектов пока нет'
          ) : closed.length ? (
            <button className="plain" onClick={() => (preview ? go('projects') : select(true))}>
              Все проекты завершены · Открыть список
            </button>
          ) : manage ? (
            <>Создайте первый проект, чтобы назначать задачи.</>
          ) : (
            'У команды пока нет проектов. Создать проект может лидер или координатор.'
          )}
        </div>
      )}
    </>
  )
}
const activeCount = (team) => team.projects.filter((p) => !p.finish).length
export default function Overview({ team, user, go, show, manage, hasProject }) {
  const mine = team.tasks
    .filter((t) => authors(t).includes(user.id) && t.status !== 3)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const metrics = [
    [Layers, 'Активные проекты', activeCount(team)],
    [ClipboardCheck, 'Мои незавершённые задачи', mine.length],
    [Clock3, 'На проверке', team.tasks.filter((t) => t.status === 2).length],
    [CheckCheck, 'Выполнено', team.tasks.filter((t) => t.status === 3).length],
  ]
  return (
    <>
      <div className="between heading">
        <div>
          <h1>Привет, {user.name.split(' ')[0]}!</h1>
          <p>
            {new Date().toLocaleDateString('ru', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}{' '}
            · {team.name}
          </p>
        </div>
        {(hasProject || manage) && (
          <Add onClick={() => show(hasProject ? 'task' : 'project')}>
            {hasProject ? 'Новая задача' : 'Новый проект'}
          </Add>
        )}
      </div>
      <div className="metrics">
        {metrics.map(([Icon, label, count], i) => (
          <div className="metric card" key={label}>
            <span className={'tile s' + [1, 0, 2, 3][i]}>
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <b>{count}</b>
            </div>
          </div>
        ))}
      </div>
      <Projects team={team} go={go} show={show} manage={manage} preview />
      <div className="split">
        <section className="card list">
          <div className="between">
            <h2>Мои задачи</h2>
            {mine.length > 4 && (
              <button className="plain" onClick={() => go('tasks')}>
                Все задачи
                <ArrowRight />
              </button>
            )}
          </div>
          <TaskRows team={team} tasks={mine.slice(0, 4)} show={show} />
        </section>
        <section className="card list">
          <h2>Активность команды</h2>
          {team.log.slice(0, 4).map((l, i) => {
            const person = team.users.find((u) => u.id === l.by)
            return (
              <button key={i} className="entry" onClick={() => show('details', l.task)}>
                <Avatar user={person} />
                <div>
                  <strong>{person.name}</strong>
                  <small>
                    {l.text} · {l.title}
                  </small>
                </div>
              </button>
            )
          })}
          {!team.log.length && <p className="empty">Здесь появятся изменения задач</p>}
        </section>
      </div>
    </>
  )
}
