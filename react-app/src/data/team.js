export const stages = ['В планах', 'В работе', 'На проверке', 'Готово']
export const priorities = ['Низкий', 'Средний', 'Высокий']
export const colors = ['#6555e9', '#108b76', '#dc6b38', '#3474bf', '#ae509e']
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
export function day(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
}
export const dateLabel = (date) =>
  !date
    ? 'Без срока'
    : date === day()
      ? 'Сегодня'
      : date === day(1)
        ? 'Завтра'
        : new Date(date + 'T12:00').toLocaleDateString('ru', {
            day: 'numeric',
            month: 'short',
            year: date.slice(0, 4) !== day().slice(0, 4) ? 'numeric' : undefined,
          })
export function newTeam(name, owner, demoPerson) {
  const creator = { id: demoPerson || uid(), name: owner, role: 'Основатель' }
  const users = demoPerson
    ? [creator, ...roster.filter((u) => u.id !== demoPerson).map((u) => ({ ...u }))]
    : [creator]
  return {
    id: uid(),
    name,
    users,
    projects: [],
    tasks: [],
    log: [],
    files: [],
  }
}
const roster = [
  { id: 'a', name: 'Анатолий Хорт', role: 'Разработчик React', github: 'any0099' },
  { id: 'b', name: 'Владислав Медведев', role: 'UI/UX-дизайнер · Вёрстка', github: 'ExecuteCake' },
]

// При обновлении демоверсии сохраняем пользовательские профили и привязки задач.
export function updateRoster(team) {
  if (team.name !== 'DevPoint') return team
  const isOldDemo = (p) =>
    p.id === 'web' &&
    p.name === 'TeamFlow' &&
    p.description === 'Рабочее пространство студенческой команды'
  if (team.projects.some(isOldDemo)) {
    team = {
      ...team,
      projects: team.projects.map((p) => (isOldDemo(p) ? { ...p, name: 'TeamSync' } : p)),
    }
  }
  if (team.rosterVersion) return team
  const users = team.users.map((u) => {
    const original =
      u.id === 'a' && u.name === 'Анатолий Хорт' && u.role === 'Руководитель · Frontend'
    const sample = u.id === 'b' && u.name === 'Мария Волкова' && u.role === 'Дизайнер · демо'
    if (u.github || (!original && !sample)) return u
    const next = roster.find((r) => r.id === u.id)
    if (
      team.users.some(
        (other) =>
          other !== u &&
          (other.name === next.name || other.github?.toLowerCase() === next.github.toLowerCase()),
      )
    )
      return u
    return { ...u, ...next }
  })
  return { ...team, users, rosterVersion: 1 }
}
export function initialTeam() {
  const team = newTeam('DevPoint', 'Анатолий Хорт')
  team.rosterVersion = 1
  team.users = roster.map((u) => ({ ...u }))
  team.projects = [
    {
      id: 'web',
      kind: 'study',
      name: 'TeamSync',
      description: 'Рабочее пространство студенческой команды',
      color: 0,
      due: '',
    },
  ]
  team.tasks = [
    {
      id: 't2',
      title: 'Настроить фильтры по участникам',
      project: 'web',
      owner: 'a',
      helpers: [],
      reviewer: '',
      description: '',
      status: 0,
      priority: 1,
      due: '',
      history: [],
    },
  ]
  return team
}
