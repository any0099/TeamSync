import { day, updateRoster } from '../data/team.js'

export const authors = (t) => [...new Set([t.owner, ...(t.helpers || [])])]
export const weight = (t) => Number(t.points) || 1
export const shortDate = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('ru') : 'Без срока')
export function stats(team, projectId) {
  const tasks = team.tasks.filter((t) => t.project === projectId)
  const accepted = tasks.filter((t) => t.status === 3)
  const total = accepted.reduce((n, t) => n + weight(t), 0)
  const rows = team.users.map((user) => {
    const assigned = tasks.filter((t) => authors(t).includes(user.id))
    const done = assigned.filter((t) => t.status === 3)
    const points = done.reduce((sum, t) => sum + weight(t) / authors(t).length, 0)
    const late = assigned.filter(
      (t) => t.due && t.due < (t.status === 3 ? t.completed || '' : day()),
    ).length
    return { user, assigned, done, points, late, share: total ? (100 * points) / total : 0 }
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
        teacher: 'Преподаватель · демо',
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
      points: r.points,
      share: r.share,
      done: r.done.length,
    })),
    tasks: summary.tasks.map((t) => ({
      title: t.title,
      status: t.status,
      points: weight(t),
      people: summary.rows
        .filter((r) => r.assigned.includes(t))
        .map((r) => r.user.name)
        .join(', '),
    })),
  }
}
