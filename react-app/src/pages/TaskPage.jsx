import { Link, useParams } from 'react-router-dom'
import { useTasksStore } from '../store/tasksStore'
import { statuses, priorities } from '../data/mock'
export default function TaskPage() {
  const { id } = useParams()
  const task = useTasksStore((s) => s.tasks.find((t) => String(t.id) === id))
  return (
    <section>
      <Link to="/tasks">← К списку</Link>
      {task ? (
        <>
          <h1>{task.title}</h1>
          <p>{task.description}</p>
          <p>
            {statuses[task.status]} · {priorities[task.priority]} приоритет
          </p>
        </>
      ) : (
        <h1>Задача не найдена</h1>
      )}
    </section>
  )
}
