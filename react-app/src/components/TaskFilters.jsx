import { useTasksStore } from '../store/tasksStore'
import { statuses } from '../data/mock'
export default function TaskFilters() {
  const filter = useTasksStore((s) => s.filter)
  const setFilter = useTasksStore((s) => s.setFilter)
  return (
    <div className="filters">
      {Object.entries({ all: 'Все', ...statuses }).map(([id, label]) => (
        <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {label}
        </button>
      ))}
    </div>
  )
}
