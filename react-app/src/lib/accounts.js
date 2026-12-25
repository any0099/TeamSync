// Local demo profiles. The shared classroom uses its own server-issued codes.
async function verifier(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    key,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}
export async function account(form, register) {
  const email = form.get('email').trim().toLowerCase()
  const password = form.get('password')
  if (!crypto.subtle) throw Error('Для входа нужен HTTPS или localhost.')
  const key = 'teamsync.local.user:' + email
  if (register) {
    const name = form.get('name').trim()
    if (password.length < 8 || !password.trim())
      throw Error('Введите пароль от 8 символов, не только пробелы.')
    if (!name) throw Error('Укажите имя.')
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const hash = await verifier(password, salt)
    if (localStorage.getItem(key)) throw Error('Этот адрес уже зарегистрирован. Выберите «Войти».')
    const scope = '-user-' + crypto.randomUUID()
    localStorage.setItem(key, JSON.stringify({ name, scope, salt: Array.from(salt), hash }))
    return { name, scope }
  }
  const record = JSON.parse(localStorage.getItem(key))
  if (!record || record.hash !== (await verifier(password, new Uint8Array(record.salt))))
    throw Error('Неверная почта или пароль.')
  return { name: record.name, scope: record.scope }
}
