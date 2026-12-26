import { useState } from 'react'
import { Bell, ChevronLeft, ChevronRight, CheckCheck } from 'lucide-react'
import { day, dateLabel } from '../data/team'
import { authors } from '../lib/education'
import { archived, projectUsers, reviewBy } from '../lib/project'
import { Modal, Add, Dot } from '../components/Kit'
import { TaskRows } from './Overview'

const iso = (d) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-')
const local = (d) => new Date(d + 'T12:00')
export function Planner({ team, user, show, go, hasProject }) {
  const today = day()
  const [selected, select] = useState(today)
  const [mine, personal] = useState(false)
  const [project, filter] = useState('')
  const d = local(selected),
    y = d.getFullYear(),
    m = d.getMonth()
  const first = new Date(y, m, 1, 12)
  const offset = (first.getDay() + 6) % 7
  const slots = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7
  const tasks = team.tasks.filter(
    (t) =>
      t.status !== 3 &&
      (!project || t.project === project) &&
      (!mine || authors(t).includes(user.id)),
  )
  const projects = team.projects.filter((p) => !p.finish && (!project || p.id === project))
  const items = [
    ...tasks.filter((t) => t.due).map((t) => ({ date: t.due, title: t.title, id: t.id })),
    ...projects
      .filter((p) => p.due && !mine)
      .map((p) => ({ date: p.due, title: p.name, id: p.id, project: true })),
  ]
  const on = (date) => items.filter((t) => t.date === date)
  const open = (t) => (t.project ? go('board', t.id) : show('details', t.id))
  const late = tasks
    .filter((t) => t.due && t.due < today)
    .sort((a, b) => a.due.localeCompare(b.due))
  return (
    <>
      <div className="between heading">
        <div>
          <h1>Календарь</h1>
          <p>Сроки активных проектов и открытых задач</p>
        </div>
        {hasProject &&
          (!project || projects.some((p) => projectUsers(team, p.id).includes(user))) && (
            <Add onClick={() => show('task', undefined, { due: selected, project })}>
              Новая задача
            </Add>
          )}
      </div>
      <div className="toolbar">
        {(project || projects.length > 1) && (
          <select
            aria-label="Проект календаря"
            value={project}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Все проекты</option>
            {team.projects
              .filter((p) => !p.finish)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        )}
        <button className="outline" aria-pressed={mine} onClick={() => personal(!mine)}>
          Мои задачи
        </button>
        <button className="outline" disabled={today === selected} onClick={() => select(today)}>
          Сегодня
        </button>
      </div>
      <section className="card month">
        <div className="between">
          <button
            className="icon"
            aria-label="Предыдущий месяц"
            disabled={y === 2000 && m === 0}
            onClick={() => select(iso(new Date(y, m - 1, 1)))}
          >
            <ChevronLeft />
          </button>
          <h2>{d.toLocaleString('ru', { month: 'long', year: 'numeric' })}</h2>
          <button
            className="icon"
            aria-label="Следующий месяц"
            disabled={y === 2100 && m === 11}
            onClick={() => select(iso(new Date(y, m + 1, 1)))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="dayGrid">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((x) => (
            <small key={x}>{x}</small>
          ))}
          {Array.from({ length: slots }, (_, i) => {
            const a = new Date(y, m, 1 + i - offset, 12),
              id = iso(a),
              rows = on(id)
            if (a.getMonth() !== m) return <span key={id} />
            return (
              <button
                key={id}
                aria-label={dateLabel(id) + ', событий ' + rows.length}
                aria-pressed={id === selected}
                className={id === today ? 'today' : ''}
                onClick={() => select(id)}
              >
                <strong>{a.getDate()}</strong>
                {rows.slice(0, 2).map((t) => (
                  <span
                    className={id < today ? 'missed' : t.project ? 'milestone' : ''}
                    key={t.id + t.title}
                    title={t.title}
                  >
                    {t.title}
                  </span>
                ))}
                {rows.length > 2 && <small>+{rows.length - 2}</small>}
                {rows.length > 0 && <i>{rows.length}</i>}
              </button>
            )
          })}
        </div>
      </section>
      <div className="summaryGrid">
        <section className="card list">
          <h2>
            {d.toLocaleDateString('ru', { day: 'numeric', month: 'long' })} · {on(selected).length}
          </h2>
          {!on(selected).length && <p className="empty">Сроков на этот день нет</p>}
          {on(selected).map((t) => (
            <button key={t.id + t.title} className="entry" onClick={() => open(t)}>
              <Dot color={t.project ? 1 : 0} />
              <div>
                <strong>{t.title}</strong>
                <small>{t.project ? 'Срок проекта' : 'Срок задачи'}</small>
              </div>
              <ChevronRight />
            </button>
          ))}
        </section>
        <section className="card list">
          <h2>Просрочено · {late.length}</h2>
          {late.length ? (
            <TaskRows tasks={late} team={team} show={show} />
          ) : (
            <p className="empty">Нет просроченных задач</p>
          )}
        </section>
      </div>
      <details className="card block undated">
        <summary>Без срока · {tasks.filter((t) => !t.due).length}</summary>
        <TaskRows tasks={tasks.filter((t) => !t.due)} team={team} show={show} />
      </details>
    </>
  )
}

function notices(team, user, leader) {
  const result = []
  for (const t of team.tasks) {
    if (archived(team, t.project)) continue
    const working = authors(t).includes(user.id)
    const checking = t.status === 2 && reviewBy(team, t)?.id === user.id
    if (!working && !leader && !checking) continue
    const add = (label, key) =>
      result.push({ label, title: t.title, id: t.id, key: JSON.stringify([t.id, key]) })
    const last = t.history.findLast((h) => !h.deleted)
    if (checking) add('Ждёт вашей проверки', ['review', t.history.length])
    if (working && t.status < 2 && t.due && t.due <= day(1))
      add(t.due < day() ? 'Срок прошёл' : t.due === day() ? 'Срок сегодня' : 'Срок завтра', [
        t.due,
        day(),
      ])
    if (last && last.by !== user.id && !checking)
      add(last.action + ' · ' + team.users.find((u) => u.id === last.by)?.name, [
        'event',
        t.history.length,
        last.date,
      ])
    if (working && t.status === 0) add('Назначено вам', ['owner', t.owner])
  }
  for (const p of team.projects.filter((p) => !p.finish)) {
    for (const item of (p.messages || []).filter((x) => x.by !== user.id).slice(0, 5)) {
      const task = team.tasks.find((t) => t.id === item.task)
      result.push({
        key: 'message-' + item.id,
        title: item.body,
        label: 'Обсуждение · ' + p.name,
        id: task?.id || p.id,
        chat: !task,
      })
    }
  }
  return result
}
export function Notifications({ team, user, show, go, leader }) {
  const storage = 'teamsync:read:' + JSON.stringify([team.id, user.id])
  const [seen, set] = useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storage))
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })
  const [open, display] = useState(false)
  const items = notices(team, user, leader)
  const unread = items.filter((i) => !seen.includes(i.key))
  function mark(keys) {
    const next = Array.from(new Set([...keys, ...seen])).slice(0, 2000)
    set(next)
    try {
      localStorage.setItem(storage, JSON.stringify(next))
    } catch {}
  }
  return (
    <>
      <button
        className="icon bell"
        aria-label={'Уведомления · ' + unread.length}
        onClick={() => display(true)}
      >
        <Bell />
        {!!unread.length && <i>{unread.length > 99 ? '99+' : unread.length}</i>}
      </button>
      {open && (
        <Modal title="Уведомления" close={() => display(false)}>
          <div className="between wrap">
            <small>Непрочитанных · {unread.length}</small>
            {unread.length > 0 && (
              <button className="plain" onClick={() => mark(items.map((i) => i.key))}>
                <CheckCheck />
                Прочитать все
              </button>
            )}
          </div>
          {!items.length && (
            <p className="empty">Здесь появятся назначения, сроки и сообщения команды.</p>
          )}
          {items.map((i) => (
            <button
              className="entry alertEntry"
              key={i.key}
              onClick={() => {
                mark([i.key])
                display(false)
                i.chat ? go('board', i.id, 'chat') : show('details', i.id)
              }}
            >
              {!seen.includes(i.key) && <Dot color={0} />}
              <div>
                <small>{i.label}</small>
                <strong>{i.title}</strong>
              </div>
              <ChevronRight />
            </button>
          ))}
        </Modal>
      )}
    </>
  )
}
