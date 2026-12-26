import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { prepareUpdate } from '../react-app/src/lib/uploads.js'

test(
  'TeamSync — доступ, синхронизация задач, вложения и перезапуск',
  { timeout: 20000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'teamsync-test-'))
    let server, base
    async function stop() {
      if (server?.exitCode === null && !server.signalCode) {
        const ended = once(server, 'exit')
        server.kill()
        await ended
      }
    }
    async function start() {
      server = spawn(process.execPath, ['server.js'], {
        cwd: new URL('.', import.meta.url),
        env: { ...process.env, PORT: '0', TEAMSYNC_MOCK_DIR: dir },
        stdio: ['ignore', 'pipe', 'inherit'],
      })
      const [line] = await once(server.stdout, 'data')
      base = String(line).trim().split(' ').at(-1)
    }
    t.after(async () => {
      await stop()
      await rm(dir, { recursive: true, force: true })
    })
    await start()
    let token
    async function api(path, method = 'GET', body, status = 200) {
      const headers = {}
      if (token) headers.Authorization = 'Bearer ' + token
      if (body && !(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json'
        body = JSON.stringify(body)
      }
      const response = await fetch(base + path, { method, headers, body })
      assert.equal(response.status, status, method + ' ' + path)
      if (status === 204) return
      return response.headers.get('content-type')?.includes('application/json')
        ? response.json()
        : response.text()
    }
    await api('/state', 'GET', null, 401)
    await api('/login', 'POST', {}, 400)
    await api('/login', 'POST', { login: 'demo', password: 'wrong' }, 401)
    const login = async (login) =>
      (await api('/login', 'POST', { login, password: 'demo123' })).token
    token = await login('demo')
    const state = await api('/state')
    const team = state.data.teams[0]
    assert.equal(team.tasks.length, 1)
    assert.equal(team.projects.length, 1)
    assert.equal(team.tasks[0].owner, 'a')
    assert.equal(team.tasks[0].reviewer, '')
    for (const invalid of [
      { name: '   ' },
      { due: '123231-01-01' },
      { due: '2026-02-29' },
      { color: -1 },
    ]) {
      const bad = structuredClone(state)
      Object.assign(bad.data.teams[0].projects[0], invalid)
      await api('/state', 'PUT', bad, 400)
    }
    await api(
      '/register',
      'POST',
      { login: 'blank@example.com', password: '        ', name: 'Тест' },
      400,
    )
    assert.deepEqual(await api('/state'), state)
    const path = '/teams/' + team.id + '/tasks'
    const task = { ...team.tasks[0], id: 'check', status: 0 }
    const created = await api(path, 'POST', { revision: state.revision, data: { task } }, 201)
    const edit = path + '/check'
    token = await login('vlad')
    await api(edit, 'PATCH', { revision: state.revision, data: { task: { status: 1 } } }, 409)
    await api(edit, 'PATCH', { revision: created.revision, data: { task: { status: 9 } } }, 400)
    for (const patch of [
      { title: '   ' },
      { due: '123231-01-01' },
      { due: '2027-02-29' },
      { project: 'unknown' },
      { description: 'x'.repeat(2001) },
      { title: 'x'.repeat(101) },
      { helpers: ['b', 'b'] },
      { priority: -1 },
      { helpers: ['a'] },
      { owner: 'unknown' },
    ]) {
      await api(edit, 'PATCH', { revision: created.revision, data: { task: patch } }, 400)
    }
    assert.equal((await api('/state')).revision, created.revision)
    token = await login('demo')
    const file = new File(['Test file'], 'проект.txt', { type: 'text/plain' })
    const files = [{ id: 'one', task: task.id, project: task.project, by: task.owner, file }]
    const changed = await api(
      edit,
      'PATCH',
      prepareUpdate(created.revision, { task: { status: 1 }, files }).body,
    )
    assert.equal((await api('/tasks/check')).status, 1)
    const second = await api(path + '/t2', 'PATCH', {
      revision: changed.revision,
      data: { task: { priority: 2, due: '2028-02-29' }, files: [] },
    })
    assert.equal(second.data.teams[0].files.length, 1)
    const download = '/files/' + changed.data.teams[0].files[0].file.__blob
    await stop()
    await start()
    await api('/state', 'GET', null, 401)
    token = await login('demo')
    assert.equal(await api(download), 'Test file')
    const demoToken = token
    const account = { login: 'test@example.com', password: 'test-demo', name: 'Тест' }
    token = (await api('/register', 'POST', account)).token
    assert.deepEqual(await api('/tasks'), [])
    await api(download, 'GET', null, 404)
    await api('/logout', 'POST', null, 204)
    await api('/tasks', 'GET', null, 401)
    token = demoToken
    await api(edit, 'DELETE', { revision: second.revision, data: {} })
    assert.equal((await api('/tasks/t2')).priority, 2)
    await api(edit, 'DELETE', { revision: second.revision + 1, data: {} }, 404)
    await api('/tasks/check', 'GET', null, 404)
    await api(download, 'GET', null, 404)
    // Two accounts, two host teams. Only the invited team can be accessed.
    const host = await api('/state')
    const privateTeam = { ...host.data.teams[0], id: 'private', tasks: [], files: [], log: [] }
    host.data.teams.push(privateTeam)
    await api('/state', 'PUT', host)
    const issue = () => api('/teams/devpoint/invitations', 'POST', null, 201)
    const cancelled = await issue()
    await api('/invitations/cancel', 'POST', cancelled, 204)
    await api('/invitations/accept', 'POST', cancelled, 410)
    const invite = await issue()
    await api('/invitations/accept', 'POST', invite, 409)
    token = (await api('/login', 'POST', account)).token
    const personal = await api('/state')
    assert.equal((await api('/invitations/preview', 'POST', invite)).name, team.name)
    await api('/invitations/accept', 'POST', invite, 204)
    await api('/invitations/accept', 'POST', invite, 410)
    const shared = await api('/state')
    assert.equal(shared.data.teams.length, 1)
    assert.equal(shared.data.teams[0].users.at(-1).id, shared.guest)
    assert.equal(shared.data.teams[0].users.at(-1).name, account.name)
    assert.equal(shared.data.school.jobs.length, 1)
    assert.ok(!shared.grants)
    await api('/teams/private/tasks', 'GET', null, 404)
    await api('/teams/devpoint/invitations', 'POST', null, 403)
    await api('/switch', 'POST', { person: 'wrong' }, 403)
    const denied = structuredClone(shared)
    denied.data.teams[0].users.pop()
    await api('/state', 'PUT', denied, 403)
    const saved = await api(path + '/t2', 'PATCH', {
      revision: shared.revision,
      data: { task: { priority: 1 } },
    })
    assert.equal(saved.data.teams.length, 1)
    await api('/switch', 'POST', { person: null }, 204)
    assert.deepEqual(await api('/state'), personal)
    token = demoToken
    const assigned = await api('/state')
    assert.equal(assigned.data.teams.length, 2)
    assert.equal(assigned.data.teams[0].tasks[0].priority, 1)
    assigned.data.teams[0].tasks[0].helpers.push(shared.guest)
    await api('/state', 'PUT', assigned)
    await stop()
    await start()
    token = (await api('/login', 'POST', account)).token
    const joined = await api('/memberships')
    assert.deepEqual(joined, [{ id: shared.guest, name: team.name }])
    await api('/switch', 'POST', { person: joined[0].id }, 204)
    assert.ok((await api('/tasks/t2')).helpers.includes(shared.guest))
    // Attempts through the state endpoint must obey the same rules as the UI.
    const guestToken = token
    const modify = async (change, status = 200) => {
      const current = await api('/state')
      change(current.data.teams[0])
      return api('/state', 'PUT', current, status)
    }
    await modify((t) => (t.leaderId = shared.guest), 403)
    await modify((t) => (t.coordinatorIds = [shared.guest]), 403)
    await modify((t) => (t.projects[0].name = 'Чужой проект'), 403)
    token = await login('vlad')
    await modify((t) => (t.leaderId = 'b'), 403)
    await api('/teams/devpoint/invitations', 'POST', null, 403)
    token = await login('demo')
    await modify((t) => (t.coordinatorIds = ['a']), 400)
    await modify((t) => (t.coordinatorIds = ['b', 'b']), 400)
    await modify((t) => (t.leaderId = 'unknown'), 400)
    await modify((t) => t.users.push({ id: 'manual', name: 'Алексей', role: 'Дизайнер' }))
    await modify((t) => Object.assign(t, { leaderId: 'manual', coordinatorIds: ['a'] }), 403)
    const formerLink = await issue()
    await modify((t) => (t.coordinatorIds = [shared.guest]))
    token = guestToken
    await modify((t) => (t.projects[0].name = 'Разработка'))
    await modify((t) => t.coordinatorIds.push('b'), 403)
    await modify((t) => (t.users[0].name = 'Другое имя'), 403)
    await api('/teams/devpoint/invitations', 'POST', null, 403)
    token = await login('demo')
    await modify((t) => (t.coordinatorIds = []))
    token = guestToken
    await modify((t) => (t.projects[0].name = 'Изменения'), 403)
    token = await login('demo')
    await modify((t) => Object.assign(t, { leaderId: shared.guest, coordinatorIds: ['a'] }))
    await api('/teams/devpoint/invitations', 'POST', null, 403)
    await modify((t) => (t.leaderId = 'b'), 403)
    token = guestToken
    await api('/invitations/preview', 'POST', formerLink, 410)
    await issue()
    await modify((t) => t.coordinatorIds.push('b'))
    await stop()
    await start()
    token = (await api('/login', 'POST', account)).token
    await api('/switch', 'POST', { person: shared.guest }, 204)
    const restored = (await api('/state')).data.teams[0]
    assert.equal(restored.leaderId, shared.guest)
    assert.deepEqual(restored.coordinatorIds, ['a', 'b'])
    await modify((t) => Object.assign(t, { leaderId: 'a', coordinatorIds: [shared.guest] }))
    await api('/teams/devpoint/invitations', 'POST', null, 403)
    token = await login('demo')
    await issue()
  },
)
