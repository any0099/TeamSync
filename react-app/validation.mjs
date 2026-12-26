import { webAddress } from './src/lib/project.js'
import { validRoles } from './src/lib/roles.js'
export function validDate(value) {
  if (value === undefined || value === '') return true
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < '2000-01-01' ||
    value > '2100-12-31'
  )
    return false
  const d = new Date(value + 'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
}
const text = (value, max = 100) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max
const description = (value) =>
  value === undefined || (typeof value === 'string' && value.length <= 2000)
function helpers(team, task) {
  const ids = task.helpers === undefined ? [] : task.helpers
  return (
    Array.isArray(ids) &&
    new Set(ids).size === ids.length &&
    ids.every((id) => id !== task.owner && team.users.some((u) => u.id === id))
  )
}
function validSubmission(v) {
  if (!text(v?.by) || !Array.isArray(v.files) || typeof v.text !== 'string' || v.text.length > 4000)
    return false
  if (v.link && (!text(v.link, 2048) || !URL.canParse(v.link) || !/^https?:\/\//i.test(v.link)))
    return false
  if (!v.link && !v.text.trim() && !v.files.length) return false
  if (v.grade != null && (![2, 3, 4, 5].includes(v.grade) || !v.reviewed)) return false
  return Array.isArray(v.snapshot?.rows) && Array.isArray(v.snapshot?.tasks)
}
export function valid(data) {
  if (!data?.school) return false
  const list = (items) =>
    Array.isArray(items) &&
    items.every((x) => text(x?.id, 128) && !/[/?#]/.test(x.id)) &&
    new Set(items.map((x) => x.id)).size === items.length
  const named = (x) => text(x.name)
  const { teams, school } = data
  return (
    list(teams) &&
    teams.length &&
    teams.every(
      (t) =>
        named(t) &&
        list(t.users) &&
        t.users.length &&
        validRoles(t) &&
        t.users.every(
          (u) =>
            named(u) &&
            text(u.role) &&
            (!u.github || (text(u.github, 39) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(u.github))),
        ) &&
        list(t.projects) &&
        t.projects.every(
          (p) =>
            named(p) &&
            [undefined, 'regular', 'study'].includes(p.kind) &&
            (p.links === undefined ||
              (list(p.links) &&
                p.links.length <= 60 &&
                p.links.every((l) => text(l.name) && webAddress(l.url)))) &&
            (p.finish === undefined ||
              (text(p.finish?.summary, 2000) &&
                validDate(p.finish.date) &&
                !!p.finish.date &&
                t.users.some((u) => u.id === p.finish.by) &&
                (!p.finish.url || webAddress(p.finish.url)) &&
                Array.isArray(t.tasks) &&
                t.tasks.every((task) => task?.project !== p.id || task.status === 3))) &&
            (p.messages === undefined ||
              (list(p.messages) &&
                p.messages.every(
                  (m) =>
                    text(m.body, 2000) &&
                    t.users.some((u) => u.id === m.by) &&
                    typeof m.time === 'string' &&
                    Number.isFinite(Date.parse(m.time)) &&
                    typeof m.task === 'string',
                ))) &&
            (p.members === undefined ||
              (Array.isArray(p.members) &&
                p.members.length > 0 &&
                new Set(p.members).size === p.members.length &&
                p.members.every((id) => t.users.some((u) => u.id === id)))) &&
            validDate(p.due) &&
            description(p.description) &&
            Number.isInteger(p.color) &&
            p.color >= 0 &&
            p.color < 5,
        ) &&
        list(t.tasks) &&
        t.tasks.every(
          (task) =>
            t.projects.some((p) => p.id === task.project) &&
            t.users.some((u) => u.id === task.owner) &&
            (task.steps === undefined ||
              (Array.isArray(task.steps) &&
                task.steps.length <= 30 &&
                task.steps.every(
                  (x) =>
                    text(x?.title, 160) &&
                    typeof x.done === 'boolean' &&
                    (task.status < 2 || x.done),
                ))) &&
            Array.isArray(task.history) &&
            task.history.every(
              (h) =>
                text(h?.action) &&
                (h.minutes === undefined ||
                  (Number.isInteger(h.minutes) && h.minutes > 0 && h.minutes <= 1440)) &&
                typeof h.text === 'string' &&
                h.text.length <= 3000 &&
                t.users.some((u) => u.id === h.by),
            ) &&
            [0, 1, 2, 3].includes(task.status) &&
            text(task.title) &&
            validDate(task.due) &&
            validDate(task.completed) &&
            description(task.description) &&
            helpers(t, task) &&
            (task.reviewer === undefined ||
              task.reviewer === '' ||
              (t.users.some((u) => u.id === task.reviewer) &&
                task.owner !== task.reviewer &&
                !task.helpers?.includes(task.reviewer))) &&
            [task.owner, ...(task.helpers || [])].every((id) => {
              const members = t.projects.find((p) => p.id === task.project)?.members
              return !members || members.includes(id)
            }) &&
            [0, 1, 2].includes(task.priority),
        ) &&
        list(t.files) &&
        t.files.every(
          (f) =>
            t.projects.some((p) => p.id === f.project) &&
            (!f.task || t.tasks.some((task) => task.id === f.task && task.project === f.project)),
        ) &&
        Array.isArray(t.log) &&
        t.log.every(
          (entry) =>
            t.users.some((u) => u.id === entry?.by) &&
            t.tasks.some((task) => task.id === entry.task) &&
            text(entry.title) &&
            text(entry.text, 3000),
        ),
    ) &&
    list(school.courses) &&
    school.courses.length &&
    school.courses.every((c) => text(c.name, 100) && text(c.teacher, 70)) &&
    list(school.posts) &&
    school.posts.every(
      (p) =>
        teams.some((t) => t.id === p.team) &&
        text(p.role, 70) &&
        text(p.skills, 180) &&
        text(p.text, 1000) &&
        list(p.applications) &&
        p.applications.every(
          (a) =>
            text(a.name, 70) &&
            text(a.message, 1000) &&
            ['Ожидает', 'Принято', 'Отказ'].includes(a.status),
        ),
    ) &&
    list(school.jobs) &&
    school.jobs.every(
      (j) =>
        text(j.title, 120) &&
        text(j.brief, 3000) &&
        !!j.due &&
        validDate(j.due) &&
        school.courses.some((c) => c.id === j.course) &&
        Array.isArray(j.targets) &&
        j.targets.length &&
        new Set(j.targets.map((x) => x.team)).size === j.targets.length &&
        j.targets.every(
          (x) =>
            teams.some(
              (t) =>
                t.id === x.team &&
                t.projects.some((p) => p.id === x.project && p.kind !== 'regular'),
            ) &&
            Array.isArray(x.versions) &&
            x.versions.every(validSubmission),
        ),
    )
  )
}
