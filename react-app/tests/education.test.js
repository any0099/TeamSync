import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, stats, snapshot, stateOf } from '../src/lib/education.js'
import { initialTeam } from '../src/data/team.js'
import { collect, validate, repository } from '../src/lib/github.js'

test('Совместные задачи делятся между участниками, повторный id не удваивает долю', () => {
  const t = initialTeam()
  t.tasks = [
    { project: 'p', owner: 'a', helpers: ['b', 'a'], status: 3, points: 5 },
    { project: 'p', owner: 'b', status: 2, points: 5 },
    { project: 'q', owner: 'b', status: 3, points: 3 },
  ]
  const s = stats(t, 'p')
  assert.equal(s.total, 1)
  assert.deepEqual(
    s.rows.map((x) => x.share),
    [50, 50],
  )
  t.tasks.push({ project: 'p', owner: 'a', status: 3 })
  assert.deepEqual(
    stats(t, 'p').rows.map((r) => r.share),
    [75, 25],
  )
  t.tasks.pop()
  const snap = snapshot(t, 'p')
  t.tasks[0].status = 1
  assert.equal(snap.total, 1)
  assert.equal(stats(t, 'p').rows[0].share, 0)
})
test('Старое хранилище сохраняет команды и файлы', () => {
  const t = initialTeam()
  const data = normalize([t])
  assert.equal(data.teams[0], t)
  assert.equal(normalize(data), data)
  assert.equal(data.school.jobs[0].targets[0].team, t.id)
})
test('Доработка, повторная сдача и итоговая оценка', () => {
  const t = { versions: [] }
  assert.equal(stateOf(t), 'Ожидает сдачи')
  t.versions.push({ feedback: 'Исправить' })
  assert.equal(stateOf(t), 'Доработка')
  t.versions.push({})
  assert.equal(stateOf(t), 'На проверке')
  t.versions[1].grade = 4
  assert.equal(stateOf(t), 'Оценено')
})
test('GitHub API читает три типа активности и проверяет адреса', async () => {
  const base = 'https://github.com/org/project'
  const data = await collect(base, async (url) => ({
    ok: true,
    json: async () =>
      url.includes('commits?')
        ? [{ html_url: base + '/commit/a', commit: { message: 'Задача' } }]
        : [{ number: 2, html_url: base + '/pull/2', title: 'PR' }],
  }))
  assert.equal(validate(data).entries.length, 3)
  assert.throws(() => repository('https://example.org/org/repo'))
  data.entries[0].url = 'file:///abc'
  assert.throws(() => validate(data))
})

test('DevPoint: обновляем стандартные профили один раз, сохраняя пользовательские правки', () => {
  const original = initialTeam()
  const t = {
    ...original,
    rosterVersion: undefined,
    users: [
      { id: 'a', name: 'Анатолий Хорт', role: 'Руководитель · Frontend' },
      { id: 'b', name: 'Мария Волкова', role: 'Дизайнер · демо' },
    ],
  }
  const data = normalize([t])
  assert.deepEqual(data.teams[0].users, original.users)
  assert.equal(data.teams[0].tasks, t.tasks)
  assert.equal(normalize(data), data)
  const other = { ...t, users: [t.users[0], { ...t.users[1], name: 'Свой профиль' }] }
  assert.equal(normalize([other]).teams[0].users[1].name, 'Свой профиль')
})

test('TeamSync сохраняет данные старого демопроекта и названия пользовательских проектов', () => {
  const team = initialTeam()
  const demo = team.projects[0]
  assert.equal(demo.name, 'TeamSync')
  team.projects = [
    { ...demo, name: 'TeamFlow' },
    { ...demo, id: 'custom', name: 'TeamFlow' },
  ]
  const next = normalize([team]).teams[0]
  assert.deepEqual(
    next.projects.map((p) => p.name),
    ['TeamSync', 'TeamFlow'],
  )
  assert.equal(next.tasks, team.tasks)
  assert.equal(next.files, team.files)
  assert.equal(normalize([next]).teams[0], next)
})
