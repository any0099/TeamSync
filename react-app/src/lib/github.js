export function repository(input) {
  const path = input
    .trim()
    .replace(/^https:\/\/github\.com\//i, '')
    .replace(/\/$/, '')
    .replace(/\.git$/i, '')
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(path) || /^\.+$/.test(path.split('/')[1]))
    throw Error('Укажите адрес вида owner/repository.')
  return path
}
export async function collect(input, request = fetch) {
  const repo = repository(input)
  async function get(path) {
    const res = await request('https://api.github.com/repos/' + repo + '/' + path, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok)
      throw Error(
        res.status === 404
          ? 'Открытый репозиторий не найден.'
          : res.status === 403 || res.status === 429
            ? 'Лимит GitHub API. Повторите позже.'
            : 'GitHub API недоступен.',
      )
    return res.json()
  }
  const [commits, pulls] = await Promise.all([
    get('commits?per_page=100'),
    get('pulls?state=all&per_page=10&sort=updated'),
  ])
  const reviews = await Promise.all(
    pulls.map((p) => get('pulls/' + p.number + '/reviews?per_page=100')),
  )
  const entries = [
    ...commits.map((c) => ({
      type: 'Коммит',
      user: c.author?.login,
      title: c.commit.message.split('\n')[0],
      url: c.html_url,
    })),
    ...pulls.map((p) => ({ type: 'PR', user: p.user?.login, title: p.title, url: p.html_url })),
    ...reviews.flatMap((list, i) =>
      list.map((r) => ({
        type: 'Ревью',
        user: r.user?.login,
        title: pulls[i].title,
        url: r.html_url,
      })),
    ),
  ]
  return { repo, entries, time: new Date().toISOString() }
}

export function validate(data) {
  const repo = repository(data.repo)
  if (
    typeof data.time !== 'string' ||
    !Number.isFinite(Date.parse(data.time)) ||
    !Array.isArray(data.entries) ||
    data.entries.length > 1110
  )
    throw Error('Неверный формат снимка.')
  const entries = data.entries.map(({ type, user, title, url }) => {
    if (
      !['Коммит', 'PR', 'Ревью'].includes(type) ||
      typeof title !== 'string' ||
      (user != null && typeof user !== 'string') ||
      typeof url !== 'string' ||
      !url.toLowerCase().startsWith('https://github.com/' + repo.toLowerCase() + '/')
    )
      throw Error('Проверьте адрес репозитория и формат записей.')
    return { type, user, title, url }
  })
  return { repo, time: data.time, entries }
}
