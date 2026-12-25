import { test } from 'node:test'
import assert from 'node:assert/strict'
import { valid, validDate } from '../validation.mjs'
import { initialTeam } from '../src/data/team.js'
import { normalize } from '../src/lib/education.js'

test('Срок необязателен. Указанная дата должна существовать и попадать в диапазон', () => {
  for (const value of [undefined, '', '2000-01-01', '2028-02-29', '2100-12-31'])
    assert.equal(validDate(value), true)
  for (const value of [
    null,
    1,
    '123231-01-01',
    '2027-02-29',
    '2025-11-31',
    '2026-01-00',
    '1999-12-31',
    '2101-01-01',
  ])
    assert.equal(validDate(value), false)
})
test('Начальная команда, баллы, соисполнители и проверка журнала', () => {
  const t = initialTeam()
  const data = normalize([t])
  assert.equal(t.projects.length, 1)
  assert.equal(t.tasks.length, 1)
  for (let points = 1; points <= 8; points++) {
    t.tasks[0].points = points
    assert.ok(valid(data))
  }
  t.tasks[0].helpers = ['bad-id']
  assert.ok(!valid(data))
  t.tasks[0].helpers = []
  t.log.push({ by: 'bad-id', task: 't2', title: 'Пример', text: 'Начало работы' })
  assert.ok(!valid(data))
})
