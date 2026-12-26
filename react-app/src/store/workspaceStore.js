import { getWorkspace, saveWorkspace } from '../services/api.js'
import { create } from 'zustand'
import { load, save, StaleData } from '../lib/storage.js'
import { normalize } from '../lib/education.js'
import { initialTeam, newTeam, day } from '../data/team.js'

const initial = {
  account: null,
  db: null,
  revision: 0,
  temporary: false,
  busy: false,
  loading: false,
  error: '',
  teamId: null,
  person: null,
  guest: null,
  teacher: false,
  connected: {},
}
let generation = 0
export const useWorkspaceStore = create((set, get) => ({
  ...initial,
  reset: () => {
    generation++
    set(initial)
  },
  clear: () => set({ error: '' }),
  selectTeam: (teamId) => set({ teamId, person: null }),
  selectPerson: (person) => set({ person }),
  open: async (account) => {
    const current = ++generation
    set({ ...initial, loading: true, account })
    const seed = () => [account.scope ? newTeam('Моя команда', account.name) : initialTeam()]
    try {
      const result = account.remote ? await getWorkspace(account.token) : await load(account.scope)
      if (current === generation)
        set({
          guest: result.guest || null,
          teacher: !!result.teacher,
          connected: result.connected || {},
          person: result.guest || account.person || null,
          db: normalize(result.data || seed()),
          revision: result.revision,
          loading: false,
        })
    } catch (error) {
      if (account.remote) {
        if (current === generation) set({ error: error.message, loading: false })
        return
      }
      if (current === generation) set({ db: normalize(seed()), temporary: true, loading: false })
    }
  },
  refreshMembers: async (replace = false) => {
    const { account, db, revision, busy } = get()
    if (!db || busy || !account?.remote) return
    const result = await getWorkspace(account.token)
    if (get().db !== db || get().busy || result.revision <= revision) return
    if (result.guest !== undefined && result.guest !== get().guest) return
    if (replace)
      return set({
        db: normalize(result.data),
        connected: result.connected || {},
        revision: result.revision,
        error: '',
      })
    const teams = db.teams.map((t) => {
      const server = result.data.teams.find((x) => x.id === t.id)
      return {
        ...t,
        users: server?.users || t.users,
        projects: t.projects.map((p) => {
          const current = server?.projects.find((q) => q.id === p.id)
          return current?.members ? { ...p, members: current.members } : p
        }),
      }
    })
    if (JSON.stringify({ ...db, teams }) === JSON.stringify(result.data))
      set({ db: result.data, connected: result.connected || {}, revision: result.revision })
  },
  update: async (teams, school = get().db.school, operation) => {
    const { busy, temporary, revision, account } = get()
    if (busy) return false
    const current = generation
    set({ busy: true, error: '' })
    const data = { teams, school }
    try {
      const next = account.remote
        ? await saveWorkspace(account.token, revision, data, operation)
        : { data, revision: temporary ? revision : await save(data, revision, account.scope) }
      if (generation !== current) return false
      set({ db: next.data, connected: next.connected || {}, revision: next.revision })
      return true
    } catch (error) {
      if (generation === current)
        set({
          error: account.remote
            ? error.message
            : error instanceof StaleData
              ? 'Данные изменились в другом окне. Обновите страницу.'
              : 'Не удалось сохранить изменения. Проверьте свободное место в браузере.',
        })
      return false
    } finally {
      if (generation === current) set({ busy: false })
    }
  },
  addTask: (ctx, task) => commitTask(ctx, task, 'Новая задача', 'POST'),
  editTask: (ctx, task) => commitTask(ctx, task, 'Задача изменена', 'PATCH'),
  setStatus: (ctx, task, status, action, text, files, minutes, assignedTo) => {
    const history = [
      ...task.history,
      {
        by: ctx.user.id,
        action,
        text,
        minutes,
        ...(assignedTo ? { assignedTo } : {}),
        date: new Date().toLocaleString('ru'),
      },
    ]
    const next = {
      ...task,
      status,
      history,
      completed: status === 3 ? task.completed || day() : undefined,
    }
    return commitTask(
      ctx,
      next,
      action,
      'PATCH',
      ctx.attach(files, task.project, task.id, task.history.length),
    )
  },
  removeTask: ({ team, patch }, id) =>
    patch(
      {
        tasks: team.tasks.filter((t) => t.id !== id),
        log: team.log.filter((l) => l.task !== id),
        files: team.files.filter((f) => f.task !== id),
      },
      { method: 'DELETE', teamId: team.id, id },
    ),
}))

// Задача, история и вложения меняются одной операцией и получают общую версию.
function commitTask({ team, user, patch }, task, text, method, uploads) {
  const files =
    uploads || team.files.map((f) => (f.task === task.id ? { ...f, project: task.project } : f))
  const tasks =
    method === 'POST' ? [task, ...team.tasks] : team.tasks.map((t) => (t.id === task.id ? task : t))
  const log = [{ task: task.id, title: task.title, by: user.id, text }, ...team.log].slice(0, 60)
  return patch({ tasks, files, log }, { method, teamId: team.id, id: task.id })
}
