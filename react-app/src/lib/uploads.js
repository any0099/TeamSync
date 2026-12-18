export const uploadLimit = 50 * 1024 * 1024
export const tooLarge =
  'За один раз можно отправить до 50 МБ. Уменьшите размер или разделите загрузку.'

// Уже сохранённые вложения остаются в JSON в виде ссылок. Новые отправляем
// в том же запросе, чтобы сервер мог принять или отклонить всю правку целиком.
export function prepareUpdate(revision, data) {
  const body = new FormData()
  let size = 0
  const json = JSON.stringify({ revision, data }, (_, value) => {
    if (!(value instanceof File)) return value
    size += value.size
    if (size > uploadLimit) throw new Error(tooLarge)
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('')
    body.append(id, value, 'upload')
    return { __blob: id, name: value.name, type: value.type, size: value.size }
  })
  body.append('state', json)
  return { body, data: JSON.parse(json).data }
}

export async function readAttachment(file, token, signal) {
  if (file instanceof Blob) return file
  const response = await fetch('/api/files/' + file.__blob, {
    headers: { Authorization: 'Bearer ' + token },
    signal: signal || AbortSignal.timeout(120000),
  })
  if (!response.ok) throw Error()
  const bytes = await response.blob()
  if (bytes.size !== file.size) throw Error()
  return bytes.slice(0, bytes.size, file.type)
}
