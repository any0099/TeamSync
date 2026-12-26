import { day, updateRoster } from '../data/team.js'

export const authors = (t) => [...new Set([t.owner, ...(t.helpers || [])])]
export const shortDate = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('ru') : 'Без срока')
export const workTime = (mins) =>
  mins < 60
    ? mins + ' мин'
    : Math.floor(mins / 60) + ' ч' + (mins % 60 ? ' ' + (mins % 60) + ' мин' : '')
export const minutesSpent = (tasks, userId) =>
  tasks.reduce(
    (sum, t) =>
      sum +
      (t.history || []).reduce(
        (n, event) => n + (!userId || event.by === userId ? event.minutes || 0 : 0),
        0,
      ),
    0,
  )
export function stats(team, projectId) {
  const tasks = team.tasks.filter((t) => t.project === projectId)
  const accepted = tasks.filter((t) => t.status === 3)
  const total = accepted.length
  const rows = team.users.map((user) => {
    const assigned = tasks.filter((t) => authors(t).includes(user.id))
    const done = assigned.filter((t) => t.status === 3)
    const contribution = done.reduce((sum, t) => sum + 1 / authors(t).length, 0)
    const late = assigned.filter(
      (t) => t.due && t.due < (t.status === 3 ? t.completed || '' : day()),
    ).length
    return {
      user,
      assigned,
      done,
      late,
      minutes: minutesSpent(tasks, user.id),
      share: total ? (100 * contribution) / total : 0,
    }
  })
  return { tasks, accepted, total, rows }
}
export const number = (value) => +value.toFixed(2)
export function initialSchool(teams) {
  const first = teams[0]
  const project = first.projects.find((p) => p.id === 'web') || first.projects[0]
  return {
    courses: [
      {
        id: 'course1',
        name: 'Разработка интерфейса прикладных решений',
        teacher: 'Преподаватель курса',
      },
    ],
    jobs: project
      ? [
          {
            id: 'job1',
            course: 'course1',
            title: 'Лабораторная №6 · Первые React-компоненты',
            due: day(7),
            brief:
              'Покажите экраны проекта, работу со списками и состоянием. Приложите макет или ссылку на результат.',
            targets: [{ team: first.id, project: project.id, versions: [] }],
          },
        ]
      : [],
    posts: [],
  }
}
export function normalize(data) {
  const db = Array.isArray(data) ? { teams: data, school: initialSchool(data) } : data
  const teams = db.teams.map(updateRoster)
  return teams.every((t, i) => t === db.teams[i]) ? db : { ...db, teams }
}
export function dateTime(iso) {
  return new Date(iso).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'short' })
}
export const last = (target) => target.versions.at(-1)
export function stateOf(target) {
  const entry = last(target)
  return entry?.grade
    ? 'Оценено'
    : entry?.feedback
      ? 'Доработка'
      : entry
        ? 'На проверке'
        : 'Ожидает сдачи'
}
export function snapshot(team, id) {
  const summary = stats(team, id)
  return {
    total: summary.total,
    rows: summary.rows.map((r) => ({
      name: r.user.name,
      share: r.share,
      done: r.done.length,
    })),
    tasks: summary.tasks.map((t) => ({
      title: t.title,
      status: t.status,
      people: summary.rows
        .filter((r) => r.assigned.includes(t))
        .map((r) => r.user.name)
        .join(', '),
    })),
  }
}
