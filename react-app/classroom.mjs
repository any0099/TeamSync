// Необязательный сервер для практикума в доверенной группе. Обслуживает только готовую страницу и API.
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync, createReadStream, existsSync } from 'node:fs'
import { isDeepStrictEqual as equal } from 'node:util'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStorage, readUpdate } from './attachments.mjs'
import { initialTeam } from './src/data/team.js'
import { normalize } from './src/lib/education.js'

const code = () => randomBytes(12).toString('base64url')
const student = code(),
  teacher = code()
const page = readFileSync(new URL('../TeamSync.html', import.meta.url), 'utf8').replace(
  '<body>',
  '<body data-classroom="yes">',
)
const dir =
  process.env.TEAMSYNC_DATA_DIR ||
  process.env.TEAMFLOW_DATA_DIR ||
  fileURLToPath(new URL('.', import.meta.url))
const file = join(dir, '.classroom.json')
let record = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { revision: 1, data: JSON.parse(JSON.stringify(normalize([initialTeam()]))) }
record.data = normalize(record.data)
const storage = openStorage(dir, record)
function valid(data) {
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

// Студенты могут дописать одну новую версию, но не менять условия задания, старые версии и оценку.
function allowedStudent(old, data) {
  const prev = old.school,
    next = data.school
  if (!equal(prev.courses, next.courses) || prev.jobs.length !== next.jobs.length) return false
  let changes = 0
  for (const [i, job] of prev.jobs.entries()) {
    const current = next.jobs[i]
    if (
      !equal({ ...current, targets: job.targets }, job) ||
      current.targets.length !== job.targets.length
    )
      return false
    for (const [n, before] of job.targets.entries()) {
      const after = current.targets[n]
      if (
        !data.teams.some(
          (t) => t.id === before.team && t.projects.some((p) => p.id === before.project),
        )
      )
        return false
      if (equal(before, after)) continue
      const version = after.versions.at(-1),
        latest = before.versions.at(-1)
      if (
        ++changes > 1 ||
        !version ||
        (!version.text?.trim() && !version.link && !version.files?.length) ||
        !Array.isArray(version.snapshot?.rows) ||
        !Array.isArray(version.snapshot?.tasks) ||
        version.reviewed ||
        version.grade != null ||
        version.feedback ||
        (latest && !latest.feedback) ||
        latest?.grade
      )
        return false
      if (!equal({ ...before, versions: [...before.versions, version] }, after)) return false
      if (version.link && !/^https?:\/\//i.test(version.link)) return false
    }
  }
  return true
}
function allowedTeacher(old, data) {
  if (!equal(old.teams, data.teams) || !equal(old.school.posts, data.school.posts)) return false
  const byID = new Map(data.school.jobs.map((j) => [j.id, j]))
  return old.school.jobs.every((j) => {
    const edit = byID.get(j.id)
    if (
      !edit ||
      !equal({ ...edit, targets: j.targets }, j) ||
      edit.targets.length !== j.targets.length
    )
      return false
    return j.targets.every((t, i) => {
      const change = edit.targets[i],
        v = change.versions.at(-1)
      if (equal(t, change)) return true
      if (
        !v ||
        t.versions.at(-1)?.reviewed ||
        !v.reviewed ||
        (![2, 3, 4, 5].includes(v.grade) && !(v.grade === null && v.feedback))
      )
        return false
      const versions = t.versions.slice()
      versions[versions.length - 1] = {
        ...versions.at(-1),
        grade: v.grade,
        feedback: v.feedback,
        reviewed: v.reviewed,
      }
      return equal({ ...t, versions }, change)
    })
  })
}
const api = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  const reply = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(page)
  }
  const download = /^\/api\/files\/([0-9a-f]{32})$/.exec(req.url)
  if (req.url !== '/api/state' && !download) return reply(404, {})
  const role =
    req.headers.authorization === 'Bearer ' + teacher
      ? 'teacher'
      : req.headers.authorization === 'Bearer ' + student
        ? 'student'
        : null
  if (!role) return reply(401, {})
  if (download) {
    if (req.method !== 'GET') return reply(405, {})
    const path = storage.lookup(download[1])
    if (!path) return reply(404, {})
    const stream = createReadStream(path)
    stream.on('error', () => (res.headersSent ? res.destroy() : reply(404, {})))
    res.on('close', () => stream.destroy())
    res.setHeader('Content-Type', 'application/octet-stream')
    res.setHeader('Content-Disposition', 'attachment')
    return stream.pipe(res)
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.setHeader('ETag', String(record.revision))
    if (req.method === 'HEAD') return res.end()
    if (req.headers['if-none-match'] === String(record.revision)) {
      res.writeHead(304)
      return res.end()
    }
    return reply(200, { ...record, role })
  }
  if (req.method !== 'PUT') return reply(405, {})
  try {
    const { revision, data, uploads } = await readUpdate(req)
    // С момента проверки версии до замены файла нет await.
    if (revision !== record.revision) return reply(409, {})
    if (!valid(data) || !(role === 'teacher' ? allowedTeacher : allowedStudent)(record.data, data))
      return reply(403, {})
    const next = { revision: revision + 1, data }
    storage.commit(next, uploads)
    record = next
    reply(200, { revision: next.revision })
  } catch (error) {
    reply(error.status || (error.code === 'ENOSPC' ? 507 : error.code ? 500 : 400), {})
  }
})
api.listen(Number(process.env.PORT || 3196), '127.0.0.1', () => {
  console.log('TeamSync  http://127.0.0.1:' + api.address().port + '/')
  console.log('Студент', student)
  console.log('Преподаватель', teacher)
})
