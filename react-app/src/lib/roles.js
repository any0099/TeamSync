// Access is independent of the free-form job description stored in user.role.
export const roleNames = { leader: 'Лидер', coordinator: 'Координатор', member: 'Участник' }
export const roleDescriptions = {
  leader: 'Назначает роли, приглашает людей, проверяет результаты и завершает проекты.',
  coordinator: 'Создаёт и редактирует проекты, меняет их состав и управляет задачами.',
  member: 'Работает с задачами и файлами, обсуждает проект и сдаёт результаты лидеру.',
}
export const leaderOf = (team) => (team.leaderId === undefined ? team.users[0].id : team.leaderId)
export function roleOf(team, id) {
  if (leaderOf(team) === id) return 'leader'
  return team.coordinatorIds?.includes(id) ? 'coordinator' : 'member'
}
export function validRoles(team) {
  const leader = leaderOf(team)
  const ids = team.coordinatorIds === undefined ? [] : team.coordinatorIds
  return (
    Array.isArray(ids) &&
    !ids.includes(leader) &&
    new Set(ids).size === ids.length &&
    [leader, ...ids].every((id) => team.users.some((u) => u.id === id))
  )
}
export function changeRole(team, target, role) {
  const current = leaderOf(team)
  if (
    target === current ||
    !team.users.some((u) => u.id === target) ||
    !Object.hasOwn(roleNames, role)
  )
    throw new Error('Проверьте участника и роль.')
  const coordinatorIds = (team.coordinatorIds || []).filter((id) => id !== target)
  if (role === 'coordinator') coordinatorIds.push(target)
  if (role === 'leader') coordinatorIds.push(current)
  return { leaderId: role === 'leader' ? target : current, coordinatorIds }
}
