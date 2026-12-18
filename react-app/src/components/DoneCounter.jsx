export default function DoneCounter({ tasks, onComplete }) {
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
