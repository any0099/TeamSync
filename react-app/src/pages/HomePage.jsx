import { useState } from 'react'
import { initialTasks, statuses } from '../data/mock.js'
import TaskList from '../components/TaskList.jsx'
import DoneCounter from '../components/DoneCounter.jsx'

export default function HomePage() {
  const [tasks, setTasks] = useState(initialTasks)
  const [filter, setFilter] = useState('all')
  const [title, setTitle] = useState('')
  const visible = filter === 'all' ? tasks : tasks.filter((task) => task.status === filter)

  function handleSubmit(event) {
    event.preventDefault()
    if (!title.trim()) return
    const id = Math.max(0, ...tasks.map((item) => item.id)) + 1
    const task = { id, title: title.trim(), status: 'todo', priority: 'medium' }
    setTasks((current) => [...current, task])
    setTitle('')
  }

  function complete(id) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, status: 'done' } : task)),
    )
  }

  return (
    <section className="panel">
      <p className="eyebrow">DevPoint · Лабораторная №6 · Часть А</p>
      <h1>Трекер задач</h1>
      <form className="row" onSubmit={handleSubmit}>
        <input
          aria-label="Название задачи"
          placeholder="Новая задача"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button className="primary">Добавить</button>
      </form>
      <div className="filters">
        {Object.entries({ all: 'Все', ...statuses }).map(([id, label]) => (
          <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <TaskList tasks={visible} />
      </div>
      <DoneCounter tasks={tasks} onComplete={complete} />
    </section>
  )
}
