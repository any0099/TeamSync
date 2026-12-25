import { useTasksStore } from '../store/tasksStore'
import { statuses, priorities } from '../data/mock.js'

export default function TaskCard({ id, title, status, priority }) {
  const remove = useTasksStore((s) => s.removeTask)
  const change = useTasksStore((s) => s.setStatus)
  return (
    <li className="task">
      <div>
        <strong>{title}</strong>
        <small>{priorities[priority]} приоритет</small>
      </div>
      <span className={status}>{statuses[status]}</span>
      <button onClick={() => change(id, status === 'done' ? 'todo' : 'done')}>
        {status === 'done' ? 'Вернуть' : 'Завершить'}
      </button>
      <button onClick={() => remove(id)}>Удалить</button>
    </li>
  )
}
