import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { isDeepStrictEqual as equal } from 'node:util'
import { uploadLimit } from './src/lib/uploads.js'

const metaLimit = 4 * 1024 * 1024
const requestLimit = uploadLimit + metaLimit + 1024 * 1024
const check = (ok, status = 400) => {
  if (!ok) throw Object.assign(new Error('Invalid upload'), { status })
}

export async function readUpdate(req) {
  check(!(Number(req.headers['content-length']) > requestLimit), 413)
  let size = 0
  const chunks = []
  for await (const part of req) {
    size += part.length
    check(size <= requestLimit, 413)
    chunks.push(part)
  }
  const bytes = Buffer.concat(chunks)
  const type = req.headers['content-type'] || ''
  const uploads = new Map()
  let json
  if (type.startsWith('multipart/form-data')) {
    const form = await new Response(bytes, { headers: { 'Content-Type': type } }).formData()
    size = 0
    for (const [id, part] of form) {
      if (id === 'state') {
        check(typeof part === 'string' && json === undefined)
        json = part
      } else {
        check(/^[0-9a-f]{32}$/.test(id) && part instanceof File && !uploads.has(id))
        size += part.size
        check(size <= uploadLimit, 413)
        uploads.set(id, new Uint8Array(await part.arrayBuffer()))
      }
    }
  } else {
    check(type.startsWith('application/json'), 415)
    json = bytes.toString()
  }
  check(typeof json === 'string')
  check(Buffer.byteLength(json) <= metaLimit, 413)
  const { revision, data } = JSON.parse(json)
  return { revision, data, uploads }
}

function files(data) {
  const items = data.teams.flatMap((t) => t.files.map((f) => f.file))
  for (const job of data.school.jobs)
    for (const target of job.targets)
      for (const version of target.versions) {
        check(Array.isArray(version.files))
        for (const f of version.files) items.push(f)
      }
  return items
}

export function openStorage(dir, record) {
  const folder = join(dir, '.classroom-files')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const path = (id) => join(folder, id)
  const current = new Map()
  // Старые файлы в Base64 переносим один раз при запуске.
  const legacy = new Map()
  for (const f of files(record.data)) {
    if (f.__file) {
      const bytes = Buffer.from(f.__file.split(',')[1], 'base64')
      delete f.__file
      f.__blob = randomBytes(16).toString('hex')
      f.size = bytes.length
      legacy.set(f.__blob, bytes)
    } else {
      check(/^[0-9a-f]{32}$/.test(f.__blob))
      current.set(f.__blob, f)
    }
  }
  function commit(next, uploads) {
    const refs = new Map()
    for (const f of files(next.data)) {
      const id = f.__blob
      check(typeof id === 'string' && /^[0-9a-f]{32}$/.test(id))
      check(typeof f.name === 'string' && f.name.length && typeof f.type === 'string')
      if (current.has(id)) check(equal(current.get(id), f) && !uploads.has(id))
      else check(uploads.has(id) && uploads.get(id).length === f.size)
      if (refs.has(id)) check(equal(refs.get(id), f))
      refs.set(id, f)
    }
    for (const id of uploads.keys()) check(refs.has(id))
    const written = []
    const cleanup = (id) => {
      try {
        unlinkSync(path(id))
      } catch {
        console.warn('Не удалено вложение', id)
      }
    }
    try {
      for (const [id, bytes] of uploads) {
        writeFileSync(path(id), bytes, { mode: 0o600, flag: 'wx' })
        written.push(id)
      }
      const temp = join(dir, '.classroom.tmp')
      writeFileSync(temp, JSON.stringify(next), { mode: 0o600 })
      renameSync(temp, join(dir, '.classroom.json'))
    } catch (error) {
      written.forEach(cleanup)
      throw error
    }
    for (const id of current.keys()) if (!refs.has(id)) cleanup(id)
    current.clear()
    refs.forEach((f, id) => current.set(id, f))
  }
  if (legacy.size) commit(record, legacy)
  return { commit, lookup: (id) => (current.has(id) ? path(id) : null) }
}
