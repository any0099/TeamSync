import { authors } from './education.js'
import { leaderOf } from './roles.js'
import { projectUsers, reviewBy } from './project.js'

// The board, the status picker and the API share the same transition rules.
export function destinations(team, task, actor) {
  const project = team.projects.find((p) => p.id === task.project)
  if (!project || project.finish) return []
  const leader = leaderOf(team) === actor
  if (task.status === 3) return leader ? [1] : []
  if (task.status === 2) return reviewBy(team, task)?.id === actor ? [1, 3] : []
  const working =
    authors(task).includes(actor) && projectUsers(team, task.project).some((u) => u.id === actor)
  if (!working && !leader) return []
  const result = [task.status === 0 ? 1 : 0]
  if (working && reviewBy(team, task)) result.push(2)
  if (working && leader) result.push(3)
  return result
}
