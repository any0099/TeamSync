import { leaderOf } from './roles.js'

export const projectUsers = (team, id) => {
  const members = team.projects.find((p) => p.id === id)?.members
  return team.users.filter((u) => !members || members.includes(u.id))
}

export function reviewers(team, t) {
  const independent = (u) => u.id !== t.owner && !t.helpers?.includes(u.id)
  const leader = team.users.find((u) => u.id === leaderOf(team))
  return leader && independent(leader)
    ? [leader]
    : projectUsers(team, t.project).filter(independent)
}
export function reviewBy(team, t) {
  if (!t) return team.users.find((u) => u.id === leaderOf(team))
  const options = reviewers(team, t)
  const id =
    t.status === 2
      ? t.history.findLast((h) => h.action === 'Результат на проверке')?.assignedTo
      : null
  return options.find((u) => u.id === id) || options[0]
}
export function withoutMessage(team, project, id) {
  return team.projects.map((p) =>
    p.id === project ? { ...p, messages: p.messages.filter((m) => m.id !== id) } : p,
  )
}

export const hasOpenSteps = (t) => t.steps?.some((step) => !step.done)
export function webAddress(value) {
  if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value)) return false
  const url = new URL(value)
  return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
}
export function archived(team, id) {
  return !!team.projects.find((p) => p.id === id)?.finish
}

export function withoutProject(teams, school, team, id) {
  const tasks = team.tasks.filter((t) => t.project !== id)
  const updated = {
    ...team,
    tasks,
    projects: team.projects.filter((p) => p.id !== id),
    files: team.files.filter((f) => f.project !== id),
    log: team.log.filter((l) => tasks.some((t) => t.id === l.task)),
  }
  const jobs = school.jobs
    .map((j) => ({
      ...j,
      targets: j.targets.filter((x) => x.team !== team.id || x.project !== id),
    }))
    .filter((j) => j.targets.length)
  return { teams: teams.map((t) => (t.id === team.id ? updated : t)), school: { ...school, jobs } }
}
