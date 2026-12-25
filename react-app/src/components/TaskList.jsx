import { useTasksStore } from '../store/tasksStore'
import TaskCard from './TaskCard'
export default function TaskList() {
  const tasks = useTasksStore((s) => s.tasks)
  const filter = useTasksStore((s) => s.filter)
  const list = tasks.filter((t) => filter === 'all' || filter === t.status)
  return list.length ? (
    <ul>
      {list.map((t) => (
        <TaskCard key={t.id} {...t} />
      ))}
    </ul>
  ) : (
    <p>Задач нет</p>
  )
}
