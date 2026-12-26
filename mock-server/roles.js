import { isDeepStrictEqual as same } from 'node:util'
import { roleOf, leaderOf } from '../react-app/src/lib/roles.js'

// The first profile belongs to the account that created a personal space.
// Transferring leadership must never change this link or reorder profiles.
export function actorId(req, team) {
  if (req.grant) return req.grant.teacher ? null : req.grant.person
  const person = req.session.user.person
  if (!person) return team.users[0].id
  if (team.users.some((u) => u.id === person)) return person
  return person === 'a' ? team.users[0].id : null
}
export function linkedIds(record, team, key) {
  return [
    ...new Set(
      [
        team.users[0].id,
        ...(key === 'demo' ? ['a', 'b'] : []),
        ...(record.grants || [])
          .filter((g) => g.team === team.id && !g.teacher)
          .map((g) => g.person),
      ].filter((id) => team.users.some((u) => u.id === id)),
    ),
  ]
}
export function canManageTeam(req, team) {
  return !!team && roleOf(team, actorId(req, team)) === 'leader'
}
export function allowedTeamChanges(req, original, team) {
  const actor = actorId(req, original)
  const role = roleOf(original, actor)
  if (!actor) return same(original, team)
  const leader = role === 'leader'
  if (
    !leader &&
    (!same(team.users, original.users) ||
      team.name !== original.name ||
      team.leaderId !== original.leaderId ||
      !same(team.coordinatorIds, original.coordinatorIds))
  )
    return false
  if (leaderOf(team) !== leaderOf(original)) {
    const linked = linkedIds(
      req.space?.record || {},
      original,
      req.grant?.key || req.session.user.scope || 'demo',
    )
    if (!linked.includes(leaderOf(team)) || !team.coordinatorIds?.includes(leaderOf(original)))
      return false
  }
  if (!leader && original.projects.some((p) => !team.projects.some((q) => q.id === p.id)))
    return false
  if (role === 'member') {
    for (const p of team.projects) {
      const prior = original.projects.find((q) => q.id === p.id)
      if (!prior || !same({ ...p, messages: null }, { ...prior, messages: null })) return false
    }
  }
  return true
}
