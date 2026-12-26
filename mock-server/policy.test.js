import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowed } from './policy.js'
import { initialTeam } from '../react-app/src/data/team.js'
import { normalize, snapshot } from '../react-app/src/lib/education.js'
import { withoutProject } from '../react-app/src/lib/project.js'
const as = (person) => ({ session: { user: { person } } })
test('Только действующий лидер принимает результат или возвращает его с замечанием', () => {
  const initial = normalize([initialTeam()])
  const group = initial.teams[0]
  group.users.push({ id: 'c', name: 'Координатор', role: 'Дизайнер' })
  group.coordinatorIds = ['c']
  Object.assign(group.tasks[0], { owner: 'b', reviewer: 'c' })
  const submitted = structuredClone(initial)
  const task = submitted.teams[0].tasks[0]
  task.status = 2
  task.history.push({ by: 'b', text: 'Отчёт', action: 'Результат на проверке' })
  assert.equal(allowed(as('b'), initial, submitted), true)
  assert.equal(allowed(as('a'), initial, submitted), false)
  const done = structuredClone(submitted)
  const target = done.teams[0].tasks[0]
  target.status = 3
  target.history.push({ by: 'b', text: '', action: 'Работа принята' })
  for (const id of ['b', 'c', 'a']) {
    target.history.at(-1).by = id
    assert.equal(allowed(as(id), submitted, done), id === 'a')
  }
  target.status = 1
  target.history.at(-1).action = 'Нужна доработка'
  assert.equal(allowed(as('a'), submitted, done), false)
  target.history.at(-1).text = 'Нет ссылки'
  assert.equal(allowed(as('a'), submitted, done), true)
  target.reviewer = 'a'
  assert.equal(allowed(as('a'), submitted, done), false)
  for (const state of [submitted, done]) {
    state.teams[0].leaderId = 'c'
    state.teams[0].coordinatorIds = ['a']
  }
  target.reviewer = 'c'
  assert.equal(allowed(as('a'), submitted, done), false)
  target.history.at(-1).by = 'c'
  assert.equal(allowed(as('c'), submitted, done), true)
})
test('Лидер закрывает свою задачу только с результатом. Архив защищён от изменений', () => {
  const old = normalize([initialTeam()])
  const done = structuredClone(old)
  const task = done.teams[0].tasks[0]
  task.status = 3
  task.history.push({ by: 'a', text: '', action: 'Завершено лидером' })
  assert.equal(allowed(as('a'), old, done), false)
  task.history[0].text = 'Готово'
  assert.equal(allowed(as('a'), old, done), true)
  const closed = structuredClone(done)
  closed.teams[0].projects[0].finish = { by: 'a', date: '2026-01-01', summary: 'Завершили' }
  assert.equal(allowed(as('a'), done, closed), true)
  assert.equal(allowed(as('b'), closed, done), false)
  assert.equal(allowed(as('a'), closed, done), true)
  const changed = structuredClone(closed)
  changed.teams[0].tasks[0].priority = 2
  assert.equal(allowed(as('a'), closed, changed), false)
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
test('Лидер отправляет на проверку другому участнику и не может сам принять', () => {
  const old = normalize([initialTeam()])
  const sent = structuredClone(old)
  const t = sent.teams[0].tasks[0]
  t.status = 2
  t.history.push({ by: 'a', text: 'Отчёт', action: 'Результат на проверке', assignedTo: 'a' })
  assert.equal(allowed(as('a'), old, sent), false)
  t.history.at(-1).assignedTo = 'b'
  assert.equal(allowed(as('a'), old, sent), true)
  const done = structuredClone(sent)
  const task = done.teams[0].tasks[0]
  task.status = 3
  task.history.push({ by: 'a', text: '', action: 'Работа принята' })
  assert.equal(allowed(as('a'), sent, done), false)
  task.history.at(-1).by = 'b'
  assert.equal(allowed(as('b'), sent, done), true)
})
test('Удаление комментария доступно только автору', () => {
  const old = normalize([initialTeam()])
  old.teams[0].tasks[0].history.push({ by: 'b', action: 'Комментарий', text: 'Черновик' })
  const next = structuredClone(old)
  Object.assign(next.teams[0].tasks[0].history.at(-1), { text: '', deleted: true })
  assert.equal(allowed(as('a'), old, next), false)
  assert.equal(allowed(as('b'), old, next), true)
})
