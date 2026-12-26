// Earlier workspaces recorded the course assignment instead of an explicit project type.
export function educational(team, project, school) {
  return (
    project.kind === 'study' ||
    (project.kind === undefined &&
      school.jobs.some((job) =>
        job.targets.some((target) => target.team === team.id && target.project === project.id),
      ))
  )
}
export function schoolView(team, school) {
  const projects = team.projects.filter((p) => educational(team, p, school))
  const ids = new Set(projects.map((p) => p.id))
  const tasks = team.tasks.filter((t) => ids.has(t.project))
  const taskIds = new Set(tasks.map((t) => t.id))
  return {
    ...team,
    projects,
    tasks,
    files: team.files.filter((f) => ids.has(f.project)),
    log: team.log.filter((e) => taskIds.has(e.task)),
  }
}
