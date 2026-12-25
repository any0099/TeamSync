export function valid(data) {
  const list = (items) =>
    Array.isArray(items) &&
    items.every((x) => typeof x.id === 'string' && x.id.length) &&
    new Set(items.map((x) => x.id)).size === items.length
  const named = (x) => typeof x.name === 'string' && x.name.trim()
  const { teams, school } = data
  return (
    list(teams) &&
    teams.length &&
    teams.every(
      (t) =>
        named(t) &&
        list(t.users) &&
        t.users.length &&
        t.users.every(named) &&
        list(t.projects) &&
        t.projects.every(
          (p) => named(p) && Number.isInteger(p.color) && p.color >= 0 && p.color < 5,
        ) &&
        list(t.tasks) &&
        t.tasks.every(
          (task) =>
            t.projects.some((p) => p.id === task.project) &&
            t.users.some((u) => u.id === task.owner) &&
            Array.isArray(task.history) &&
            [0, 1, 2, 3].includes(task.status) &&
            typeof task.title === 'string',
        ) &&
        list(t.files) &&
        t.files.every(
          (f) =>
            t.projects.some((p) => p.id === f.project) &&
            (!f.task || t.tasks.some((task) => task.id === f.task)),
        ) &&
        Array.isArray(t.log),
    ) &&
    list(school.courses) &&
    school.courses.length &&
    list(school.posts) &&
    school.posts.every(
      (p) => teams.some((t) => t.id === p.team) && Array.isArray(p.applications),
    ) &&
    list(school.jobs) &&
    school.jobs.every(
      (j) =>
        school.courses.some((c) => c.id === j.course) &&
        Array.isArray(j.targets) &&
        j.targets.length &&
        j.targets.every(
          (x) =>
            teams.some((t) => t.id === x.team && t.projects.some((p) => p.id === x.project)) &&
            Array.isArray(x.versions),
        ),
    )
  )
}
