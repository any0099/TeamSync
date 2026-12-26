import { test } from 'node:test'
import assert from 'node:assert/strict'
import { view, mergeTeam, accessibleFiles } from './invitations.js'
import { valid } from '../react-app/validation.mjs'
import { readFileSync } from 'node:fs'

test('Доступ преподавателя ограничен учебными проектами, в том числе при сохранении', () => {
  const { teams, school } = JSON.parse(readFileSync(new URL('./db.json', import.meta.url)))
  const team = teams[0]
  delete team.projects[0].kind
  team.projects.push({ ...team.projects[0], id: 'personal', kind: 'regular' })
  team.tasks.push({ ...team.tasks[0], id: 'secret', project: 'personal' })
  team.log.push({ task: 'secret', by: 'a', text: 'Отчёт', title: 'Закрытый проект' })
  team.files.push({ id: 'doc', project: 'personal', file: { __blob: 'private' } })
  const req = {
    space: { record: { data: { teams, school } } },
    grant: { key: 'demo', team: team.id, teacher: true },
  }
  const visible = view(req).data
  assert.deepEqual(
    visible.teams[0].projects.map((p) => p.id),
    ['web'],
  )
  assert.equal(visible.teams[0].tasks.length, 1)
  assert.equal(
    visible.teams[0].log.some((l) => l.task === 'secret'),
    false,
  )
  assert.equal(accessibleFiles(visible).has('private'), false)
  assert.deepEqual(mergeTeam(req, visible, new Set()).teams, teams)
  assert.equal(valid(visible), true)
  for (const kind of ['regular', 'unknown']) {
    const change = structuredClone(visible)
    change.teams[0].projects[0].kind = kind
    assert.equal(valid(change), false)
  }
})
