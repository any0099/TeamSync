const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001'
async function request(path, method = 'GET', body) {
  let res
  try {
    res = await fetch(API + path, {
      method,
      signal: AbortSignal.timeout(10000),
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw Error('Сервер недоступен. Проверьте подключение и повторите запрос.')
  }
  if (res.status === 204) return null
  const data = await res.json()
  if (!res.ok) throw Error(data.message || 'Ошибка сервера ' + res.status)
  return data
}
export const loginRequest = (login, password) => request('/login', 'POST', { login, password })
export const getTasks = () => request('/tasks')
export const createTask = (task) => request('/tasks', 'POST', task)
export const updateTask = (id, fields) => request('/tasks/' + id, 'PATCH', fields)
export const deleteTask = (id) => request('/tasks/' + id, 'DELETE')
