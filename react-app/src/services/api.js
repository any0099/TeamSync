import { prepareUpdate } from '../lib/uploads.js'

export const offline =
  typeof document !== 'undefined' && !!document.querySelector('meta[name=offline]')

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch('/api' + path, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(120000),
    })
  } catch {
    throw new Error('Нет связи с сервером. Проверьте подключение и повторите попытку.')
  }
  if (response.status === 204) return
  const result = await response.json().catch(() => null)
  if (!response.ok || !result)
    throw Object.assign(
      new Error(result?.message || 'Сервер TeamSync недоступен. Проверьте запуск mock-server.'),
      { status: response.status },
    )
  return result
}
export async function signInRequest(form, register) {
  const user = await request(register ? '/register' : '/login', {
    method: 'POST',
    body: { login: form.get('email'), password: form.get('password'), name: form.get('name') },
  })
  if (!user.remote || !user.token)
    throw new Error('Проверьте, что на порту 3001 запущен сервер TeamSync.')
  return user
}
export const endSession = (token) => request('/logout', { method: 'POST', token })
export const getWorkspace = (token) => request('/state', { token })

export function saveWorkspace(token, revision, data, operation) {
  if (!operation)
    return request('/state', { method: 'PUT', token, body: prepareUpdate(revision, data).body })
  const { teamId, id, method } = operation
  const team = data.teams.find((t) => t.id === teamId)
  const path =
    '/teams/' +
    encodeURIComponent(teamId) +
    '/tasks' +
    (method === 'POST' ? '' : '/' + encodeURIComponent(id))
  if (operation.priority !== undefined) {
    return request(path, {
      method,
      token,
      body: { revision, data: { task: { priority: operation.priority } } },
    })
  }
  const payload =
    method === 'DELETE'
      ? {}
      : { task: team.tasks.find((t) => t.id === id), entry: team.log[0], files: team.files }
  return request(path, { method, token, body: prepareUpdate(revision, payload).body })
}

export const inviteMember = (token, teamId, body) =>
  request('/teams/' + encodeURIComponent(teamId) + '/invitations', { method: 'POST', token, body })
export const invitation = (token, action, code) =>
  request('/invitations/' + action, { method: 'POST', token, body: { code } })
export const memberships = (token) => request('/memberships', { token })
export const switchSpace = (token, person) =>
  request('/switch', { method: 'POST', token, body: { person } })
