import TaskCard from './TaskCard.jsx'

export default function TaskList({ tasks }) {
  if (!tasks.length) return <p>Нет задач с таким статусом.</p>
  return (
    <ul>
      {tasks.map((task) => (
        <TaskCard key={task.id} {...task} />
      ))}
    </ul>
  )
}
