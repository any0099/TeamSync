import test from 'node:test'
import assert from 'node:assert/strict'
import { initialTeam } from '../src/data/team.js'
import { destinations } from '../src/lib/transitions.js'

test('Перенос зависит от статуса, исполнителя и текущего лидера', () => {
  const team = initialTeam()
  const task = { ...team.tasks[0], owner: 'b' }
  const moves = (actor, status) => destinations(team, { ...task, status }, actor)
  assert.deepEqual(moves('b', 0), [1, 2])
  assert.deepEqual(moves('b', 1), [0, 2])
  assert.deepEqual(moves('b', 2), [])
  assert.deepEqual(moves('b', 3), [])
  assert.deepEqual(moves('a', 0), [1])
  assert.deepEqual(moves('a', 2), [1, 3])
  assert.deepEqual(moves('a', 3), [1])
  team.leaderId = 'b'
  assert.deepEqual(moves('b', 1), [0, 2, 3])
  assert.deepEqual(moves('a', 2), [1,3])
  team.projects[0].finish = { summary: 'Завершён' }
  assert.deepEqual(moves('b', 3), [])
})
