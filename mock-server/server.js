import { allowed } from './policy.js'
import { invitations, mergeTeam, view, accessibleFiles } from './invitations.js'
import express from 'express'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStorage, readUpdate } from '../react-app/attachments.mjs'
import { valid, validDate } from '../react-app/validation.mjs'
import { newTeam, day } from '../react-app/src/data/team.js'
import { normalize } from '../react-app/src/lib/education.js'

const app = express()
const root = process.env.TEAMSYNC_MOCK_DIR || fileURLToPath(new URL('./.data', import.meta.url))
const { users, teams, school } = JSON.parse(readFileSync(new URL('./db.json', import.meta.url)))
const sessions = new Map()
const spaces = new Map()
const derive = promisify(scrypt)
const random = () => randomBytes(32).toString('hex')
const fail = (res, status, message) => res.status(status).json({ message })
mkdirSync(root, { recursive: true, mode: 0o700 })

function workspace(user) {
  const key = user.scope || 'demo'
  if (!spaces.has(key)) {
    const dir = join(root, key)
    const file = join(dir, '.classroom.json')
    const record = existsSync(file)
      ? JSON.parse(readFileSync(file, 'utf8'))
      : {
          revision: 1,
          data: user.scope ? normalize([newTeam('Моя команда', user.name)]) : { teams, school },
        }
    // Older teams in the shared demo may have only the founder profile.
    if (key === 'demo')
      for (const t of record.data.teams) {
        if (!t.users.some((u) => u.id === 'b'))
          t.users.push({ id: 'b', name: 'Владислав Медведев', role: 'UI/UX-дизайнер' })
      }
    const storage = openStorage(dir, record)
    if (!existsSync(file)) storage.commit(record, new Map())
    spaces.set(key, { record, storage })
  }
  return spaces.get(key)
}

app.disable('x-powered-by')
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.post(['/login', '/register'], express.json({ limit: '4kb' }), async (req, res) => {
  const { login, password, name } = req.body || {}
  if (
    typeof login !== 'string' ||
    !login.trim() ||
    typeof password !== 'string' ||
    !password.trim() ||
    password.length > 128
  )
    return fail(res, 400, 'Введите логин и пароль.')
  const id = login.trim().toLowerCase()
  if (id.length > 254) return fail(res, 400, 'Слишком длинный логин.')
  const file = join(root, 'accounts.json')
  const accounts = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [])
  let user = users.find((u) => u.login === id)
  if (user && req.socket.remoteAddress !== req.socket.localAddress)
    return fail(res, 403, 'С другого устройства используйте свой аккаунт или зарегистрируйтесь.')
  if (req.path.toLowerCase().replace(/\/$/, '') === '/register') {
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 60 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id) ||
      password.length < 8
    )
      return fail(res, 400, 'Укажите имя, почту и пароль от 8 символов.')
    const salt = random()
    const hash = (await derive(password, salt, 64)).toString('hex')
    const all = accounts()
    if (user || all.some((u) => u.login === id))
      return fail(res, 409, 'Этот адрес уже зарегистрирован.')
    user = { login: id, name: name.trim(), scope: random(), salt, hash }
    writeFileSync(file, JSON.stringify([...all, user]), { mode: 0o600 })
  } else {
    user ||= accounts().find((u) => u.login === id)
    const ok = user?.hash
      ? timingSafeEqual(await derive(password, user.salt, 64), Buffer.from(user.hash, 'hex'))
      : user?.password === password
    if (!ok) return fail(res, 401, 'Неверный логин или пароль.')
  }
  for (const [key, session] of sessions) if (session.expires <= Date.now()) sessions.delete(key)
  const token = random()
  sessions.set(token, { user, expires: Date.now() + 8 * 3600000 })
  res.json({ name: user.name, person: user.person, token, remote: true })
})

app.use((req, res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
  const session = sessions.get(token)
  if (!session || session.expires <= Date.now()) {
    sessions.delete(token)
    return fail(res, 401, 'Сессия истекла. Выйдите и войдите снова.')
  }
  if (req.method === 'POST' && req.path === '/logout') {
    sessions.delete(token)
    return res.sendStatus(204)
  }
  req.session = session
  req.space = workspace(session.user)
  next()
})

const revokeOldInvites = invitations(app, root, workspace)
app.get('/state', (req, res) => res.json(view(req)))
app.get('/teams', (req, res) => res.json(view(req).data.teams))
app.get('/school', (req, res) => res.json(view(req).data.school))
app.get('/files/:id', (req, res) => {
  if (req.grant && !accessibleFiles(view(req).data).has(req.params.id))
    return fail(res, 404, 'Вложение не найдено.')
  const file = req.space.storage.lookup(req.params.id)
  if (!file) return fail(res, 404, 'Вложение не найдено.')
  res
    .type('application/octet-stream')
    .set('Content-Disposition', 'attachment')
    .sendFile(file, { dotfiles: 'allow' })
})
for (const key of ['tasks', 'users', 'projects', 'files']) {
  app.get(['/' + key, '/teams/:teamId/' + key], (req, res) => {
    const selected = view(req).data.teams.filter(
      (t) => !req.params.teamId || t.id === req.params.teamId,
    )
    if (!selected.length) return fail(res, 404, 'Команда не найдена.')
    let items = selected.flatMap((t) => t[key])
    if (req.query.status !== undefined)
      items = items.filter((x) => String(x.status) === req.query.status)
    res.json(items)
  })
}
app.get('/tasks/:id', (req, res) => {
  const item = view(req)
    .data.teams.flatMap((t) => t.tasks)
    .find((t) => t.id === req.params.id)
  if (!item) return fail(res, 404, 'Задача не найдена.')
  res.json(item)
})

// Проверяем версию после чтения тела. Между проверкой и записью нет await.
async function update(req, res) {
  const { revision, data, uploads } = await readUpdate(req)
  const space = req.space
  const old = view(req)
  if (revision !== old.revision)
    return fail(res, 409, 'Данные уже изменены. Обновите страницу и повторите действие.')
  let next = data
  if (req.params.teamId) {
    const team = old.data.teams.find((t) => t.id === req.params.teamId)
    if (!team) return fail(res, 404, 'Команда не найдена.')
    const id = req.params.id || data?.task?.id
    const prev = team.tasks.find((t) => t.id === id)
    const add = req.method === 'POST'
    if (add && prev) return fail(res, 409, 'Задача с таким идентификатором уже существует.')
    if (!add && !prev) return fail(res, 404, 'Задача не найдена.')
    const copy = { ...team }
    if (req.method === 'DELETE') {
      copy.tasks = team.tasks.filter((t) => t.id !== id)
      copy.log = team.log.filter((x) => x.task !== id)
      copy.files = team.files.filter((f) => f.task !== id)
    } else {
      if (!data?.task || !Object.keys(data.task).length)
        return fail(res, 400, 'Нет полей для сохранения.')
      const task = { ...prev, ...data.task }
      if (!validDate(task.due))
        return fail(res, 400, 'Укажите существующую дату выполнения с 2000 по 2100 год.')
      if (!team.users.some((u) => u.id === task.owner))
        return fail(res, 400, 'Выберите исполнителя из команды.')
      if (!team.projects.some((p) => p.id === task.project))
        return fail(res, 400, 'Выберите проект команды.')
      if (typeof task.title === 'string') task.title = task.title.trim()
      if (!id || task.id !== id || typeof task.title !== 'string' || !task.title.trim())
        return fail(res, 400, 'Укажите название задачи.')
      if (![0, 1, 2].includes(task.priority))
        return fail(res, 400, 'Недопустимый приоритет задачи.')
      if (task.status !== 3) delete task.completed
      else task.completed ||= day()
      copy.tasks = add ? [task, ...team.tasks] : team.tasks.map((t) => (t.id === id ? task : t))
      if (data.entry && (data.entry.task !== id || !team.users.some((u) => u.id === data.entry.by)))
        return fail(res, 400, 'Ошибка в истории задачи.')
      if (data.entry) copy.log = [data.entry, ...team.log].slice(0, 60)
      if (data.files !== undefined) {
        if (!Array.isArray(data.files)) return fail(res, 400, 'Некорректный список вложений.')
        // Изменяя одну карточку, нельзя удалить файлы других задач и проекта.
        copy.files = [
          ...data.files.filter((f) => f.task === id),
          ...team.files.filter((f) => f.task !== id),
        ]
      }
    }
    next = { ...old.data, teams: old.data.teams.map((t) => (t === team ? copy : t)) }
  }
  if (
    Array.isArray(next?.teams) &&
    next.teams.some((t) => Array.isArray(t?.projects) && t.projects.some((p) => !validDate(p?.due)))
  )
    return fail(res, 400, 'Проверьте дату завершения проекта. Допустимы годы с 2000 по 2100.')
  if (!valid(next)) return fail(res, 400, 'Проверьте поля и связи объектов.')
  if (!allowed(req, old.data, next))
    return fail(
      res,
      403,
      'У вас нет прав на это действие. Проверьте свою роль в команде и назначение задачи.',
    )
  if (req.grant) {
    next = mergeTeam(req, next, uploads)
    if (!next) return fail(res, 403, 'Можно менять только проекты своей команды.')
  }
  if (!valid(next)) return fail(res, 400, 'Проверьте поля и связи объектов.')
  const record = { ...space.record, revision: revision + 1, data: next }
  if (Buffer.byteLength(JSON.stringify(record)) > 4 * 1024 * 1024)
    return fail(res, 413, 'Слишком большой объём данных.')
  space.storage.commit(record, uploads)
  space.record = record
  revokeOldInvites(req.grant?.key || req.session.user.scope || 'demo', next.teams)
  res.status(req.method === 'POST' ? 201 : 200).json(view(req))
}

app.put('/state', update)
app.post('/teams/:teamId/tasks', update)
app.patch('/teams/:teamId/tasks/:id', update)
app.delete('/teams/:teamId/tasks/:id', update)
app.use((req, res) => fail(res, 404, 'Нет такого адреса API.'))
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.status === 415) return fail(res, 415, 'Ожидается JSON или форма.')
  if (error.status === 413) return fail(res, 413, 'Превышен лимит загрузки.')
  if (error.status === 400 || error instanceof SyntaxError || error instanceof TypeError)
    return fail(res, 400, 'Некорректные данные запроса.')
  console.error(error.message)
  fail(res, 500, 'Ошибка сервера. Повторите попытку.')
})
export function launch(port, host) {
  const site = express()
  const folder = fileURLToPath(new URL('../site/', import.meta.url))
  site.use('/api', app)
  site.use(express.static(folder))
  site.get(/.*/, (_, res) => res.sendFile(join(folder, 'index.html')))
  return site.listen(port, host)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = app.listen(Number(process.env.PORT ?? 3001), '127.0.0.1', () =>
    console.log('TeamSync API http://127.0.0.1:' + server.address().port),
  )
}
