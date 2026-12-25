import { authors } from './education.js'

export const projectUsers = (team, id) => {
  const members = team.projects.find((p) => p.id === id)?.members
  return team.users.filter((u) => !members || members.includes(u.id))
}

export function reviewBy(team, task) {
  if (task.reviewer === '') return undefined
  const eligible = projectUsers(team, task.project).filter((u) => !authors(task).includes(u.id))
  return eligible.find((u) => u.id === task.reviewer) || (!task.reviewer && eligible[0])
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
