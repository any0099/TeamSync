import { useState } from 'react'
import { useTasksStore } from '../store/tasksStore'
export default function TaskForm() {
  const [title, setTitle] = useState('')
  const add = useTasksStore((s) => s.addTask)
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault()
        if (title.trim() && add({ title: title.trim(), priority: 'medium', status: 'todo' }))
          setTitle('')
      }}
    >
      <input
        aria-label="Название задачи"
        placeholder="Новая задача"
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button className="primary" disabled={!title.trim()}>
        Добавить
      </button>
    </form>
  )
}
