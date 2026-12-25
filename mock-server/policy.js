import { isDeepStrictEqual as same } from 'node:util'
import { authors, stateOf, snapshot } from '../react-app/src/lib/education.js'
import { reviewBy, projectUsers } from '../react-app/src/lib/project.js'

const byId = (list, id) => list.find((x) => x.id === id)
function taskChange(team, previous, task, actor) {
  if (!previous) return task.status === 0 && !task.history.length
  if (same(previous, task)) return true
  const i = previous.history.length
  if (!same(previous.history, task.history.slice(0, i)) || task.history.length > i + 1) return false
  const event = task.history[i]
  if (event && event.by !== actor) return false
  const from = previous.status,
    to = task.status
  if (from >= 2 || to >= 2) {
    for (const k of ['project', 'owner', 'helpers', 'reviewer', 'title', 'description', 'due'])
      if (!same(task[k], previous[k])) return false
  }
  if (from === to) return true
  const reviewer = reviewBy(team, previous)
  const canReview = reviewer?.id === actor && !authors(previous).includes(actor)
  if (from === 2) return canReview && !!event && (to === 3 || (to === 1 && !!event.text.trim()))
  if (from === 3) return canReview && to === 1
  if (!authors(previous).includes(actor)) return false
  if (to === 2)
    return (
      !!reviewer &&
      !!event &&
      (!!event.text.trim() ||
        team.files.some((f) => f.task === task.id && f.entry === i && f.by === actor))
    )
  return to < 2
}

// Full-state saves and single-task requests must enforce the same transitions.
export function allowed(req, old, next) {
  const teacher = !!req.grant?.teacher
  if (teacher) {
    if (!same(old.teams, next.teams) || !same(old.school.posts, next.school.posts)) return false
  } else {
    if (!same(old.school.courses, next.school.courses)) return false
    for (const original of old.teams) {
      const team = byId(next.teams, original.id)
      if (
        !team ||
        !same(
          original.users.map((u) => u.id),
          team.users.slice(0, original.users.length).map((u) => u.id),
        )
      )
        return false
      const actor =
        req.grant?.person ||
        byId(original.users, req.session.user.person)?.id ||
        original.users[0].id
      for (const p of team.projects) {
        const previous = byId(original.projects, p.id)
        const messages = p.messages || [],
          prior = previous?.messages || []
        if (
          !same(messages, prior) &&
          (messages.length !== prior.length + 1 ||
            messages[0].by !== actor ||
            !same(messages.slice(1), prior) ||
            !projectUsers(team, p.id).some((u) => u.id === actor))
        )
          return false
      }
      for (const f of team.files) {
        const prior = byId(original.files, f.id)
        if (
          !prior &&
          (f.by !== actor || !projectUsers(team, f.project).some((u) => u.id === actor))
        )
          return false
        if (
          prior &&
          (!same(f.file, prior.file) ||
            f.by !== prior.by ||
            f.entry !== prior.entry ||
            f.task !== prior.task)
        )
          return false
      }
      for (const f of original.files)
        if (
          !byId(team.files, f.id) &&
          byId(team.projects, f.project) &&
          (!f.task || byId(team.tasks, f.task)) &&
          (f.entry != null || (req.grant && f.by !== actor))
        )
          return false
      for (const task of team.tasks) {
        const previous = byId(original.tasks, task.id)
        if (!same(previous, task) && !projectUsers(team, task.project).some((u) => u.id === actor))
          return false
        if (!taskChange(team, previous, task, actor)) return false
      }
      if (req.grant) {
        for (const p of original.projects) {
          const current = byId(team.projects, p.id)
          if (!current || !same(p.members, current.members)) return false
        }
        if (original.tasks.some((t) => !byId(team.tasks, t.id) && !authors(t).includes(actor)))
          return false
      }
    }
    for (const t of next.teams) if (!byId(old.teams, t.id) && t.tasks.length) return false
  }
  for (const job of next.school.jobs) {
    const prior = byId(old.school.jobs, job.id)
    if (!prior) {
      if (!teacher || job.targets.some((t) => t.versions.length)) return false
      continue
    }
    if (!same({ ...job, targets: null }, { ...prior, targets: null })) return false
    for (const target of job.targets) {
      const before = prior.targets.find(
        (x) => x.team === target.team && x.project === target.project,
      )
      if (!before) return false
      if (same(before, target)) continue
      const a = before.versions,
        b = target.versions,
        v = b.at(-1)
      if (teacher) {
        if (
          stateOf(before) !== 'На проверке' ||
          !v?.reviewed ||
          (!v.grade && !v.feedback?.trim()) ||
          b.length !== a.length ||
          !same(a.slice(0, -1), b.slice(0, -1))
        )
          return false
        const { grade, feedback, reviewed, ...rest } = v
        if (!same(rest, a.at(-1))) return false
      } else {
        const group = byId(old.teams, target.team)
        const actor =
          req.grant?.person || byId(group.users, req.session.user.person)?.id || group.users[0].id
        if (
          !projectUsers(group, target.project).some((u) => u.id === actor) ||
          v?.by !== byId(group.users, actor)?.name ||
          !same(v?.snapshot, snapshot(group, target.project))
        )
          return false
        if (
          !['Ожидает сдачи', 'Доработка'].includes(stateOf(before)) ||
          b.length !== a.length + 1 ||
          !same(a, b.slice(0, -1)) ||
          v.grade ||
          v.feedback ||
          v.reviewed
        )
          return false
      }
    }
  }
  for (const j of old.school.jobs)
    for (const t of j.targets) {
      const kept = byId(next.school.jobs, j.id)?.targets.some(
        (x) => x.team === t.team && x.project === t.project,
      )
      if (!kept && byId(next.teams, t.team)?.projects.some((p) => p.id === t.project)) return false
    }
  return true
}
