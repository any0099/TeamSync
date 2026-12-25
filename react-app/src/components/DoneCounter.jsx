import { useTasksStore } from '../store/tasksStore'
export default function DoneCounter() {
  const tasks = useTasksStore((s) => s.tasks)
  const setStatus = useTasksStore((s) => s.setStatus)
  const onComplete = (id) => setStatus(id, 'done')
  const count = tasks.filter((task) => task.status === 'done').length
  const next = tasks.find((task) => task.status !== 'done')
  return (
    <div className="row counter">
      <strong aria-live="polite">
        Выполнено задач: {count} из {tasks.length}
      </strong>
      <button disabled={!next} onClick={() => onComplete(next.id)}>
        Завершить первую открытую
      </button>
    </div>
  )
}
