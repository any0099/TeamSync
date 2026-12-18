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
        : new Date(date + 'T12:00').toLocaleDateString('ru', { day: 'numeric', month: 'short' })
export function newTeam(name, owner) {
  return {
    id: uid(),
    name,
    users: [{ id: uid(), name: owner, role: 'Руководитель' }],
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
      name: 'TeamSync',
      description: 'Рабочее пространство студенческой команды',
      color: 0,
      due: day(14),
    },
    {
      id: 'ui',
      name: 'Дизайн-система',
      description: 'Библиотека компонентов и стилей',
      color: 1,
      due: day(8),
    },
    {
      id: 'docs',
      name: 'Защита проекта',
      description: 'Материалы для презентации на защите',
      color: 2,
      due: day(20),
    },
  ]
  const rows = [
    [
      'web',
      'Собрать доску задач',
      1,
      'a',
      0,
      2,
      'Разбить доску на четыре колонки и добавить перенос карточек.',
    ],
    ['ui', 'Проверить компоненты формы', 2, 'b', 0, 1],
    ['web', 'Настроить фильтры по участникам', 0, 'a', 1, 1],
    ['docs', 'Подготовить план выступления', 1, 'a', 2, 1],
    ['web', 'Описать сценарий сдачи', 2, 'a', 3, 2],
    ['web', 'Сверстать навигацию', 3, 'a', -1, 2],
    ['ui', 'Подобрать цвета', 3, 'b', -1, 1],
    ['web', 'Согласовать структуру проекта', 3, 'b', -2, 1],
    ['ui', 'Подготовить иконки', 3, 'b', -2, 0],
    ['web', 'Проверить мобильную версию', 0, 'b', 4, 1],
    ['docs', 'Оформить титульный слайд', 3, 'b', -1, 0],
    ['docs', 'Записать демонстрацию', 0, 'a', 7, 0],
    ['ui', 'Собрать палитру статусов', 1, 'b', 1, 1],
    ['docs', 'Проверить ссылки на исходники', 0, 'b', 5, 0],
    ['web', 'Сверстать карточку задачи по макету', 1, 'b', 2, 2],
  ]
  team.tasks = rows.map(([project, title, status, owner, days, priority, description = ''], i) => ({
    id: 't' + i,
    points: [5, 2, 3, 2, 1, 3, 1, 2, 2, 3, 1, 2, 3, 1, 3][i],
    helpers: [0, 7].includes(i) ? ['a', 'b'].filter((id) => id !== owner) : [],
    completed: status === 3 ? day(days) : undefined,
    project,
    title,
    status,
    owner,
    due: day(days),
    priority,
    description,
    history:
      status === 2
        ? [
            {
              by: owner,
              text:
                i === 1
                  ? 'Проверены текстовые поля и кнопки. Ошибки ввода выделены цветом.'
                  : 'Сценарий готов. Создать задачу → прикрепить результат → отправить на проверку.',
              action: 'Результат на проверке',
            },
          ]
        : [],
  }))
  team.log = [1, 5, 4, 0].map((i, j) => ({
    task: 't' + i,
    by: team.tasks[i].owner,
    text: ['Сдача на проверку', 'Задача выполнена', 'Сдача на проверку', 'Начало работы'][j],
    title: team.tasks[i].title,
  }))
  return team
}
