export const initialTasks = [
  { id: 1, title: 'Подготовить отчёт', status: 'in-progress', priority: 'high' },
  { id: 2, title: 'Согласовать макет', status: 'done', priority: 'medium' },
  { id: 3, title: 'Проверить сборку', status: 'todo', priority: 'low' },
]

export const statuses = {
  todo: 'К выполнению',
  'in-progress': 'В работе',
  done: 'Готово',
}
export const priorities = { high: 'Высокий', medium: 'Средний', low: 'Низкий' }

