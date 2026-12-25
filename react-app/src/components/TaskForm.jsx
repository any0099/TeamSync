import { useState } from 'react'
import { TextField } from '@consta/uikit/TextField'
import { Select } from '@consta/uikit/Select'
import { Button } from '@consta/uikit/Button'
import { priorities } from '../data/mock'
import { useTasksStore } from '../store/tasksStore'
const items = Object.entries(priorities).map(([id, label]) => ({ id, label }))
export default function TaskForm() {
  const [title, setTitle] = useState('')
  const [priority, select] = useState(items[1])
  const add = useTasksStore((s) => s.addTask)
  const saving = useTasksStore((s) => s.saving)
  async function save(e) {
    e.preventDefault()
    if (title.trim() && (await add({ title: title.trim(), priority: priority.id, status: 'todo' })))
      setTitle('')
  }
  return (
    <form className="newTask" onSubmit={save}>
      <TextField
        value={title}
        label="Название"
        placeholder="Новая задача"
        onChange={(v) => setTitle(v ?? '')}
      />
      <Select
        items={items}
        label="Приоритет"
        value={priority}
        onChange={(v) => select(v || items[1])}
      />
      <Button type="submit" disabled={!title.trim() || saving} label="Добавить" />
    </form>
  )
}
