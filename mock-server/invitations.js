import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import express from 'express'

const id = () => randomBytes(24).toString('hex')
const fail = (res, code, message) => res.status(code).json({ message })
const scope = (user) => user.scope || 'demo'
const principal = (user) => user.scope || user.login

// Only expose the selected team. The owner's other teams, school and grants stay private.
const emptySchool = {
  courses: [{ id: 'course1', name: 'Проект', teacher: 'Преподаватель' }],
  jobs: [],
  posts: [],
}
export function view(req) {
  const { revision, data } = req.space.record
  if (!req.grant) return { revision, data }
  const teams = data.teams.filter((t) => t.id === req.grant.team)
  return { revision, data: { teams, school: emptySchool }, guest: req.grant.person }
}

export function mergeTeam(req, next, uploads) {
  const { data } = req.space.record
  const team = next?.teams?.[0]
  const current = view(req).data.teams[0]
  if (
    next?.teams?.length !== 1 ||
    team?.id !== current.id ||
    !isDeepStrictEqual(team.users, current.users) ||
    team.name !== current.name ||
    !isDeepStrictEqual(next.school, emptySchool)
  )
    return
  const visible = new Set(current.files.map((f) => f.file.__blob))
  if (
    !Array.isArray(team.files) ||
    team.files.some((f) => !visible.has(f?.file?.__blob) && !uploads.has(f?.file?.__blob))
  )
    return
  return { ...data, teams: data.teams.map((t) => (t.id === team.id ? team : t)) }
}

export function invitations(app, root, workspace) {
  const invites = new Map()
  // Membership lives in the same atomic record as the team roster.
  const grants = []
  for (const key of readdirSync(root)) {
    if (!/^(demo|[0-9a-f]{64})$/.test(key)) continue
    const path = join(root, key, '.classroom.json')
    if (!existsSync(path)) continue
    const record = JSON.parse(readFileSync(path, 'utf8'))
    for (const grant of record.grants || []) grants.push({ ...grant, key })
  }
  const spaceFor = (key) => workspace({ scope: key === 'demo' ? undefined : key })
  const findTeam = ({ key, team }) => spaceFor(key).record.data.teams.find((t) => t.id === team)
  const mine = (req) =>
    grants.filter(
      (g) =>
        g.account === principal(req.session.user) &&
        findTeam(g)?.users.some((u) => u.id === g.person),
    )
  const json = express.json({ limit: '2kb' })
  app.get('/memberships', (req, res) => {
    res.json(mine(req).map((g) => ({ id: g.person, name: findTeam(g).name })))
  })
  app.post('/switch', json, (req, res) => {
    const person = req.body?.person
    const grant = person === null ? null : mine(req).find((g) => g.person === person)
    if (grant === undefined) return fail(res, 403, 'Нет доступа к этой команде.')
    req.session.grant = grant
    res.sendStatus(204)
  })
  app.post('/teams/:teamId/invitations', (req, res) => {
    if (req.session.grant) return fail(res, 403, 'Приглашения создаёт владелец команды.')
    const key = scope(req.session.user)
    const team = req.params.teamId
    if (!findTeam({ key, team })) return fail(res, 404, 'Команда не найдена.')
    for (const [code, invite] of invites) if (invite.expires <= Date.now()) invites.delete(code)
    const code = id()
    invites.set(code, { key, team, expires: Date.now() + 86400000 })
    res.status(201).json({ code })
  })
  app.post('/invitations/:action', json, (req, res) => {
    const code = req.body?.code
    const invite = invites.get(code)
    if (!invite || invite.expires <= Date.now())
      return fail(res, 410, 'Ссылка недействительна или уже использована. Запросите новую.')
    const { user } = req.session
    const team = findTeam(invite)
    if (!team) return fail(res, 410, 'Команда больше не существует.')
    if (req.params.action === 'cancel') {
      if (scope(user) !== invite.key) return fail(res, 403, 'Нет доступа.')
      invites.delete(code)
      return res.sendStatus(204)
    }
    if (req.params.action === 'preview') return res.json({ name: team.name })
    if (req.params.action !== 'accept') return fail(res, 404, 'Неизвестное действие.')
    if (scope(user) === invite.key)
      return fail(res, 409, 'Вы уже в этой команде. Передайте ссылку новому участнику.')
    const existing = mine(req).find((g) => g.key === invite.key && g.team === team.id)
    if (existing) {
      req.session.grant = existing
      return res.sendStatus(204)
    }
    const space = spaceFor(invite.key)
    const old = space.record
    const grant = { account: principal(user), team: team.id, person: id() }
    const member = { id: grant.person, name: user.name, role: 'Участник' }
    const teams = old.data.teams.map((t) =>
      t === team ? { ...t, users: [...t.users, member] } : t,
    )
    const record = {
      revision: old.revision + 1,
      data: { ...old.data, teams },
      grants: [...(old.grants || []), grant],
    }
    if (Buffer.byteLength(JSON.stringify(record.data)) > 4 * 1024 * 1024)
      return fail(res, 413, 'Превышен размер данных команды.')
    space.storage.commit(record, new Map())
    space.record = record
    req.session.grant = { ...grant, key: invite.key }
    grants.push(req.session.grant)
    invites.delete(code)
    res.sendStatus(204)
  })
  app.use((req, res, next) => {
    req.grant = req.session.grant
    if (req.grant) {
      if (!mine(req).includes(req.grant)) return fail(res, 403, 'Доступ к команде закрыт.')
      req.space = spaceFor(req.grant.key)
    }
    next()
  })
}
