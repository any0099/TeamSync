import { create } from 'zustand'
import * as api from '../services/api'
export const useTasksStore = create((set, get) => {
  let generation = 0
  async function save(request, apply) {
    if (get().saving || get().loading) return false
    set({ saving: true, error: '' })
    try {
      const result = await request()
      set((state) => ({ ...apply(state, result), saving: false }))
      return true
    } catch (e) {
      set({ error: e.message, saving: false })
      return false
    }
  }
  return {
    tasks: [],
    filter: 'all',
    error: '',
    loading: true,
    saving: false,
    setFilter: (filter) => set({ filter }),
    loadTasks: async () => {
      if (get().saving) return
      const current = ++generation
      set({ loading: true, error: '' })
      try {
        const tasks = await api.getTasks()
        if (generation === current) set({ tasks, loading: false })
      } catch (e) {
        if (generation === current) set({ error: e.message, loading: false })
      }
    },
    addTask: (task) =>
      save(
        () => api.createTask(task),
        (s, created) => ({ tasks: [...s.tasks, created], filter: 'all' }),
      ),
    removeTask: (id) =>
      save(
        () => api.deleteTask(id),
        (s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }),
      ),
    setStatus: async (id, status) =>
      save(
        () => api.updateTask(id, { status }),
        (s, updated) => ({ tasks: s.tasks.map((t) => (t.id === id ? updated : t)) }),
      ),
  }
})
