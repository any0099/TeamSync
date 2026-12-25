import { create } from 'zustand'
import { initialTasks } from '../data/mock'
export const useTasksStore = create((set) => ({
  tasks: initialTasks,
  filter: 'all',
  setFilter: (filter) => set({ filter }),
  addTask: (task) => {
    set((s) => ({
      tasks: [...s.tasks, { ...task, id: Math.max(0, ...s.tasks.map((t) => t.id)) + 1 }],
      filter: 'all',
    }))
    return true
  },
  removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
  setStatus: (id, status) =>
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, status } : t)) })),
}))
