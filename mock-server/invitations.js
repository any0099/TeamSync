import { schoolView } from '../react-app/projectType.mjs'
import { canManageTeam, linkedIds as connected, actorId } from './roles.js'
import { leaderOf } from '../react-app/src/lib/roles.js'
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
export function accessibleFiles(data) {
  const ids = new Set(data.teams.flatMap((t) => t.files.map((f) => f.file.__blob)))
  for (const j of data.school.jobs)
    for (const t of j.targets)
      for (const v of t.versions) for (const f of v.files) ids.add(f.__blob)
  return ids
}
export function view(req) {
  const { revision, data } = req.space.record
  if (!req.grant)
    return {
      revision,
      data,
      connected: Object.fromEntries(
        data.teams.map((t) => [t.id, connected(req.space.record, t, scope(req.session.user))]),
      ),
    }
  const teams = data.teams
    .filter((t) => t.id === req.grant.team)
    .map((t) => (req.grant.teacher ? schoolView(t, data.school) : t))
  const jobs = data.school.jobs
    .map((j) => ({ ...j, targets: j.targets.filter((x) => x.team === req.grant.team) }))
    .filter((j) => j.targets.length)
  const courses = data.school.courses.filter(
    (c) => jobs.some((j) => j.course === c.id) || c.team === req.grant.team,
  )
  if (!courses.length)
    courses.push({
      id: 'default-' + req.grant.team,
      name: 'Проектная работа',
      teacher: 'Преподаватель',
      team: req.grant.team,
    })
  return {
    revision,
    data: { teams, school: { courses, jobs, posts: [] } },
    connected: { [teams[0].id]: connected(req.space.record, teams[0], req.grant.key) },
    guest: req.grant.person,
    teacher: !!req.grant.teacher,
  }
}
export function mergeTeam(req, next, uploads) {
  const { data } = req.space.record
  const team = next.teams[0]
  const visible = view(req).data
  const current = visible.teams[0]
  if (
    next.teams.length !== 1 ||
    team.id !== current.id ||
    (!canManageTeam(req, current) && !isDeepStrictEqual(team.users, current.users)) ||
    team.name !== current.name ||
    next.school.posts.length
  )
    return
  const files = accessibleFiles(visible)
  for (const id of accessibleFiles(next)) if (!files.has(id) && !uploads.has(id)) return
  const courses = [...data.school.courses]
  for (const course of next.school.courses) {
    const prior = courses.find((c) => c.id === course.id)
    if (prior && !isDeepStrictEqual(prior, course)) return
    if (!prior && (next.school.jobs.some((j) => j.course === course.id) || req.grant.teacher))
      courses.unshift({ ...course, team: team.id })
  }
  const jobs = data.school.jobs
    .map((j) => ({
      ...j,
      targets: j.targets.filter(
        (x) =>
          req.grant.teacher || x.team !== team.id || team.projects.some((p) => p.id === x.project),
      ),
    }))
    .filter((j) => j.targets.length)
  for (const job of next.school.jobs) {
    const index = jobs.findIndex((j) => j.id === job.id)
    if (index === -1) jobs.unshift(job)
    else {
      const before = jobs[index]
      if (!before.targets.some((x) => x.team === team.id)) return
      jobs[index] = {
        ...before,
        targets: before.targets.map((x) => (x.team === team.id ? job.targets[0] : x)),
      }
    }
  }
  return {
    school: { ...data.school, courses, jobs },
    teams: req.grant.teacher ? data.teams : data.teams.map((t) => (t.id === team.id ? team : t)),
  }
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
        findTeam(g) &&
        (g.teacher || findTeam(g).users.some((u) => u.id === g.person)),
    )
  const json = express.json({ limit: '2kb' })
  app.get('/memberships', (req, res) => {
    res.json(
      mine(req).map((g) => ({
        id: g.person,
        name: findTeam(g).name + (g.teacher ? ' · Преподаватель' : ''),
      })),
    )
  })
  app.post('/switch', json, (req, res) => {
    const person = req.body?.person
    const grant = person === null ? null : mine(req).find((g) => g.person === person)
    if (grant === undefined) return fail(res, 403, 'Нет доступа к этой команде.')
    req.session.grant = grant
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
  app.post('/teams/:teamId/invitations', json, (req, res) => {
    const key = req.grant?.key || scope(req.session.user)
    if (req.grant && req.grant.team !== req.params.teamId)
      return fail(res, 403, 'Нет доступа к команде.')
    const team = req.params.teamId
    if (!findTeam({ key, team })) return fail(res, 404, 'Команда не найдена.')
    if (!canManageTeam(req, findTeam({ key, team })))
      return fail(res, 403, 'Только лидер может приглашать участников.')
    for (const [code, invite] of invites) if (invite.expires <= Date.now()) invites.delete(code)
    const code = id()
    const project = req.body?.project
    if (project && !findTeam({ key, team }).projects.some((p) => p.id === project && !p.finish))
      return fail(res, 404, 'Проект не найден.')
    const person = req.body?.person
    const group = findTeam({ key, team })
    if (
      person &&
      (req.body.teacher ||
        !group.users.some((u) => u.id === person) ||
        connected(req.space.record, group, key).includes(person))
    )
      return fail(res, 409, 'Этот профиль недоступен для подключения.')
    invites.set(code, {
      issuer: actorId(req, group),
      key,
      team,
      project,
      person,
      teacher: req.body?.teacher === true,
      expires: Date.now() + 86400000,
    })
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
    if (invite.issuer !== leaderOf(team))
      return fail(res, 410, 'Лидер команды изменился. Запросите новую ссылку.')
    if (req.params.action === 'cancel') {
      if (
        (req.grant?.key || scope(user)) !== invite.key ||
        (req.grant && req.grant.team !== team.id) ||
        !canManageTeam(req, team)
      )
        return fail(res, 403, 'Нет доступа.')
      invites.delete(code)
      return res.sendStatus(204)
    }
    if (invite.project && !team.projects.some((p) => p.id === invite.project && !p.finish))
      return fail(res, 410, 'Проект удалён.')
    if (req.params.action === 'preview')
      return res.json({ name: team.name, teacher: invite.teacher })
    if (req.params.action !== 'accept') return fail(res, 404, 'Неизвестное действие.')
    if (scope(user) === invite.key)
      return fail(res, 409, 'Вы уже в этой команде. Передайте ссылку новому участнику.')
    const existing = mine(req).find((g) => g.key === invite.key && g.team === team.id)
    if (existing) {
      if (!!existing.teacher !== invite.teacher)
        return fail(res, 409, 'Для преподавателя нужен отдельный аккаунт.')
      if (invite.project)
        return fail(
          res,
          409,
          'Вы уже в команде. Попросите добавить вас в проект через список участников.',
        )
      invites.delete(code)
      req.session.grant = existing
      return res.sendStatus(204)
    }
    const space = spaceFor(invite.key)
    const old = space.record
    if (
      invite.person &&
      (!team.users.some((u) => u.id === invite.person) ||
        connected(old, team, invite.key).includes(invite.person))
    )
      return fail(res, 410, 'Профиль уже занят.')
    const grant = {
      account: principal(user),
      team: team.id,
      person: invite.person || id(),
      teacher: invite.teacher,
    }
    const member = { id: grant.person, name: user.name, role: 'Участник' }
    const teams = old.data.teams.map((t) =>
      t === team && !invite.teacher
        ? {
            ...t,
            users: invite.person ? t.users : [...t.users, member],
            projects: t.projects.map((p) =>
              p.id === invite.project && p.members && !p.members.includes(member.id)
                ? { ...p, members: [...p.members, member.id] }
                : p,
            ),
          }
        : t,
    )
    const record = {
      revision: invite.teacher ? old.revision : old.revision + 1,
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

  // A transfer permanently revokes outstanding links, even if the old leader returns.
  return (key, teams) => {
    for (const [code, invite] of invites) {
      if (invite.key !== key) continue
      const team = teams.find((t) => t.id === invite.team)
      if (!team || invite.issuer !== leaderOf(team)) invites.delete(code)
    }
  }
}
