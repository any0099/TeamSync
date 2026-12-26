import { destinations } from '../react-app/src/lib/transitions.js'
import { actorId, allowedTeamChanges, canManageTeam } from './roles.js'
import { roleOf, leaderOf } from '../react-app/src/lib/roles.js'
import { isDeepStrictEqual as same } from 'node:util'
import { authors, stateOf, snapshot } from '../react-app/src/lib/education.js'
import { hasOpenSteps, projectUsers, reviewers, reviewBy } from '../react-app/src/lib/project.js'

const byId = (list, id) => list.find((x) => x.id === id)
function taskChange(team, previous, task, actor, leader, manage) {
  if (!previous) return task.status === 0 && !task.history.length
  if (same(previous, task)) return true
  const i = previous.history.length
  if (task.history.length === i) {
    const changed = previous.history
      .map((h, n) => (same(h, task.history[n]) ? -1 : n))
      .filter((n) => n >= 0)
    if (changed.length) {
      const n = changed[0],
        h = previous.history[n]
      return (
        changed.length === 1 &&
        h.by === actor &&
        h.action === 'Комментарий' &&
        !h.deleted &&
        same(task.history[n], { ...h, text: '', deleted: true }) &&
        same({ ...task, history: previous.history }, previous) &&
        !team.files.some((f) => f.task === task.id && f.entry === n)
      )
    }
  }
  if (!same(previous.history, task.history.slice(0, i)) || task.history.length > i + 1) return false
  const event = task.history[i]
  if (
    event?.deleted ||
    (event?.assignedTo !== undefined &&
      (task.status !== 2 ||
        previous.status >= 2 ||
        !reviewers(team, previous).some((u) => u.id === event.assignedTo)))
  )
    return false
  if (event && event.by !== actor) return false
  const from = previous.status,
    to = task.status
  const working = authors(previous).includes(actor)
  if (event?.minutes && (!working || from >= 2)) return false
  if (from >= 2 || to >= 2 || (!manage && !working)) {
    for (const k of [
      'project',
      'owner',
      'helpers',
      'reviewer',
      'title',
      'description',
      'due',
      'steps',
    ])
      if (!same(task[k], previous[k])) return false
  }
  if (from === to) return !event || event.action === 'Комментарий'
  if (from === 2)
    return (
      reviewBy(team, previous)?.id === actor &&
      !!event &&
      ((to === 3 && event.action === (working ? 'Завершено лидером' : 'Работа принята')) ||
        (to === 1 && event.action === 'Нужна доработка' && !!event.text.trim()))
    )
  if (from === 3) return leader && to === 1 && event?.action === 'Задача открыта снова'
  if (to < 2) return leader || working
  if (!working) return false
  const result =
    event &&
    (event.text.trim() ||
      team.files.some((f) => f.task === task.id && f.entry === i && f.by === actor))
  if (!result || hasOpenSteps(task)) return false
  return to === 3
    ? leader && event.action === 'Завершено лидером'
    : !!reviewBy(team, previous) && to === 2 && event.action === 'Результат на проверке'
}

// Closing and reopening are isolated changes. No task or file edits can hide in either request.
function lifecycle(original, team, actor, leader) {
  for (const p of team.projects) {
    const prior = byId(original.projects, p.id)
    if (!prior?.finish && !p.finish) continue
    if (!prior || !same({ ...p, finish: null }, { ...prior, finish: null })) return false
    if (
      !same(prior.finish, p.finish) &&
      (!leader || (p.finish && (prior.finish || p.finish.by !== actor)))
    )
      return false
    for (const key of ['tasks', 'files']) {
      const inProject = (t) => t[key].filter((x) => x.project === p.id)
      if (!same(inProject(original), inProject(team))) return false
    }
  }
  return !original.projects.some((p) => p.finish && !byId(team.projects, p.id))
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
      if (!allowedTeamChanges(req, original, team)) return false
      const actor = actorId(req, original)
      const manage = roleOf(original, actor) !== 'member'
      const leader = canManageTeam(req, original)
      if (!lifecycle(original, team, actor, leader)) return false
      if (!leader) {
        const posts = (school) => school.posts.filter((p) => p.team === original.id)
        if (!same(posts(old.school), posts(next.school))) return false
      }
      for (const p of team.projects) {
        const previous = byId(original.projects, p.id)
        const messages = p.messages || [],
          prior = previous?.messages || []
        if (
          !same(messages, prior) &&
          !(
            messages.length === prior.length - 1 &&
            projectUsers(team, p.id).some((u) => u.id === actor) &&
            prior.some(
              (m, i) =>
                m.by === actor &&
                same(
                  messages,
                  prior.filter((_, k) => k !== i),
                ),
            )
          ) &&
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
          (f.by !== actor ||
            (!leader && !projectUsers(team, f.project).some((u) => u.id === actor)))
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
          (f.entry != null
            ? !(
                f.by === actor &&
                byId(original.tasks, f.task)?.history[f.entry]?.action === 'Комментарий' &&
                byId(team.tasks, f.task)?.history[f.entry]?.deleted
              )
            : !manage && f.by !== actor)
        )
          return false
      for (const task of team.tasks) {
        const previous = byId(original.tasks, task.id)
        if (
          !leader &&
          !same(previous, task) &&
          !projectUsers(team, task.project).some((u) => u.id === actor)
        )
          return false
        if (
          previous &&
          previous.status !== task.status &&
          !destinations(original, previous, actor).includes(task.status)
        )
          return false
        if (!taskChange(team, previous, task, actor, leader, manage)) return false
      }
      if (
        !manage &&
        original.tasks.some(
          (t) => !byId(team.tasks, t.id) && (t.status >= 2 || !authors(t).includes(actor)),
        )
      )
        return false
    }
    for (const t of next.teams) {
      if (byId(old.teams, t.id)) continue
      if (
        req.grant ||
        t.tasks.length ||
        t.projects.some((p) => p.finish) ||
        t.coordinatorIds?.length ||
        leaderOf(t) !== actorId(req, t) ||
        leaderOf(t) !== t.users[0].id
      )
        return false
    }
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
        const actor = actorId(req, group)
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
