import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowed } from './policy.js'
import { initialTeam } from '../react-app/src/data/team.js'
import { normalize, snapshot } from '../react-app/src/lib/education.js'
import { withoutProject } from '../react-app/src/lib/project.js'
const as = (person) => ({ session: { user: { person } } })
test('Сдаёт исполнитель, проверяет только назначенный коллега', () => {
  const initial = normalize([initialTeam()])
  const submitted = structuredClone(initial)
  const task = submitted.teams[0].tasks[0]
  task.status = 2
  task.history.push({ by: 'a', text: 'Отчёт', action: 'Результат на проверке' })
  assert.equal(allowed(as('a'), initial, submitted), true)
  assert.equal(allowed(as('b'), initial, submitted), false)
  const done = structuredClone(submitted)
  const target = done.teams[0].tasks[0]
  target.status = 3
  target.history.push({ by: 'a', text: '', action: 'Работа принята' })
  assert.equal(allowed(as('a'), submitted, done), false)
  target.history.at(-1).by = 'b'
  assert.equal(allowed(as('b'), submitted, done), true)
  assert.equal(allowed(as('a'), submitted, done), false)
  target.status = 1
  assert.equal(allowed(as('b'), submitted, done), false)
  target.history.at(-1).text = 'Нет ссылки'
  assert.equal(allowed(as('b'), submitted, done), true)
  target.reviewer = 'a'
  assert.equal(allowed(as('b'), submitted, done), false)
})
test('Студент не может оценить сдачу. Преподаватель не может изменить результат.', () => {
  const initial = normalize([initialTeam()])
  const teacher = { grant: { teacher: true } }
  const submitted = structuredClone(initial)
  submitted.school.jobs[0].targets[0].versions.push({
    by: 'Анатолий',
    text: 'Отчёт',
    files: [],
    snapshot: snapshot(initial.teams[0], 'web'),
  })
  const marked = structuredClone(submitted)
  const v = marked.school.jobs[0].targets[0].versions[0]
  Object.assign(v, { feedback: 'Зачтено', grade: 5, reviewed: new Date().toISOString() })
  assert.equal(allowed(as('a'), submitted, marked), false)
  assert.equal(allowed(teacher, submitted, marked), true)
  v.text = 'Замена'
  assert.equal(allowed(teacher, submitted, marked), false)
})
test('При удалении проекта не затрагиваются задачи и материалы соседнего проекта', () => {
  const initial = normalize([initialTeam()])
  const t = initial.teams[0]
  t.projects.push({ id: 'other', name: 'Второй проект' })
  t.tasks.push({ ...t.tasks[0], project: 'other', id: 'otherTask' })
  t.files = [{ project: 'web' }, { project: 'other' }]
  t.log = t.tasks.map((task) => ({ task: task.id }))
  const result = withoutProject(initial.teams, initial.school, t, 'web')
  assert.equal(result.teams[0].projects[0].id, 'other')
  assert.deepEqual(result.teams[0].log, [{ task: 'otherTask' }])
  assert.deepEqual(result.teams[0].files, [{ project: 'other' }])
  assert.equal(result.school.jobs.length, 0)
  assert.equal(t.projects.length, 2)
})
