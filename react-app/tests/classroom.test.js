import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { mkdtemp, writeFile, rm, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { normalize } from '../src/lib/education.js'
import { initialTeam } from '../src/data/team.js'
import { prepareUpdate, uploadLimit } from '../src/lib/uploads.js'

async function storage(t) {
  const dir = await mkdtemp(join(tmpdir(), 'teamsync-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}
async function start(t, dir) {
  const child = spawn(process.execPath, ['classroom.mjs'], {
    env: { ...process.env, PORT: '0', TEAMSYNC_DATA_DIR: dir },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode) return
    const done = once(child, 'exit')
    child.kill()
    await done
  }
  t.after(stop)
  const values = []
  for await (const line of createInterface({ input: child.stdout })) {
    values.push(line.split(' ').at(-1))
    if (values.length === 3) break
  }
  assert.equal(values.length, 3)
  const [url, student, teacher] = values
  const get = (path = 'state', token = student, options = {}) =>
    fetch(url + 'api/' + path, { headers: { Authorization: 'Bearer ' + token }, ...options })
  const put = (state, token = student) =>
    get('state', token, { method: 'PUT', body: prepareUpdate(state.revision, state.data).body })
  return { stop, get, put, teacher, state: async () => (await get()).json() }
}
function attach(data, bytes) {
  const files = data.teams[0].files
  files.push({
    id: 'f' + files.length,
    project: 'web',
    by: 'a',
    file: new File([bytes], 'Отчёт №6.bin'),
  })
}
test('Двоичные и пустые файлы с одинаковым именем сохраняются после перезапуска', async (t) => {
  const dir = await storage(t)
  let api = await start(t, dir)
  const initial = await api.state()
  const bytes = new Uint8Array([0, 2, 255, 13, 10])
  attach(initial.data, bytes)
  attach(initial.data, '')
  assert.equal((await api.put(initial)).status, 200)
  assert.equal((await api.put(initial)).status, 409)
  await api.stop()
  api = await start(t, dir)
  const state = await api.state()
  const files = state.data.teams[0].files
  assert.equal(files[0].file.name, 'Отчёт №6.bin')
  assert.deepEqual([...prepareUpdate(state.revision, state.data).body.keys()], ['state'])
  const path = 'files/' + files[0].file.__blob
  assert.equal((await api.get(path, 'wrong')).status, 401)
  assert.deepEqual(new Uint8Array(await (await api.get(path, api.teacher)).arrayBuffer()), bytes)
  assert.equal((await (await api.get('files/' + files[1].file.__blob)).arrayBuffer()).byteLength, 0)
  files.splice(0, 1)
  assert.equal((await api.put(state)).status, 200)
  assert.equal((await api.get(path)).status, 404)
  assert.equal((await readdir(join(dir, '.classroom-files'))).length, 1)
})
test('Сервер отклоняет несовместимые роли, отсутствующие вложения и некорректные данные', async (t) => {
  const dir = await storage(t)
  const api = await start(t, dir)
  const state = await api.state()
  state.data.teams[0].name = 'Изменено'
  assert.equal((await api.put(state, api.teacher)).status, 403)
  state.data.school.jobs[0].title = 'Изменено'
  assert.equal((await api.put(state)).status, 403)
  const next = await api.state()
  next.data.teams[0].files.push({
    id: 'x',
    project: 'web',
    file: { __blob: '0'.repeat(32), name: 'abc', size: 5, type: '' },
  })
  assert.equal((await api.put(next)).status, 400)
  next.data.teams[0].users = []
  assert.equal((await api.put(next)).status, 403)
  assert.equal((await api.state()).revision, state.revision)
  assert.deepEqual(await readdir(join(dir, '.classroom-files')), [])
})
test('Перенос старых вложений из JSON сохраняет содержимое', async (t) => {
  const dir = await storage(t)
  const data = normalize([initialTeam()])
  data.teams[0].files.push({
    id: 'f',
    by: 'a',
    project: 'web',
    file: { __file: 'data:text/plain;base64,YWJj', name: 'test.txt', type: 'text/plain' },
  })
  const path = join(dir, '.classroom.json')
  await writeFile(path, JSON.stringify({ revision: 9, data }))
  const api = await start(t, dir)
  const state = await api.state()
  const file = state.data.teams[0].files[0].file
  assert.equal((await readFile(path, 'utf8')).includes('__file'), false)
  assert.equal(await (await api.get('files/' + file.__blob)).text(), 'abc')
  assert.equal(state.revision, 9)
})
test('Лимит учитывает сумму новых вложений, включая несколько файлов', () => {
  const big = new File([new Uint8Array(uploadLimit / 2)], 'large')
  assert.throws(() => prepareUpdate(1, [big, big, new File(['x'], 'last')]), /50 МБ/)
})
