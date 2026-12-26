import { useState, useRef, useEffect } from 'react'
import { GitPullRequest, RefreshCw, ExternalLink } from 'lucide-react'
import { collect, validate } from '../lib/github'
import { dateTime } from '../lib/education'
import { ProjectPicker } from './Contribution'

export function GitPanel({ team, patch, selected, go, manage }) {
  const [pid, set] = useState(selected || team.projects[0]?.id)
  const project = team.projects.find((p) => p.id === pid)
  if (!project)
    return (
      <button className="outline" onClick={() => go('projects')}>
        Сначала создайте проект
      </button>
    )
  return (
    <section>
      <div className="between heading">
        <h1>Активность GitHub</h1>
        {!selected && team.projects.length > 1 && (
          <ProjectPicker team={team} id={pid} choose={set} />
        )}
      </div>
      <Connection
        key={pid}
        manage={manage && !project.finish}
        project={project}
        team={team}
        patch={patch}
        go={go}
      />
    </section>
  )
}

function Connection({ project, team, patch, go, manage }) {
  const [busy, wait] = useState(false),
    [error, warn] = useState('')
  const git = project.git
  const current = useRef(null)
  useEffect(() => {
    current.current = { patch, team }
    return () => {
      current.current = null
    }
  }, [patch])
  function save(data) {
    const active = current.current
    return active?.patch({
      projects: active.team.projects.map((p) => (p.id === project.id ? { ...p, git: data } : p)),
    })
  }
  async function importFile(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    wait(true)
    try {
      if (file.size > 3000000) throw Error()
      await save(validate(JSON.parse(await file.text())))
      warn('')
    } catch {
      warn('Не удалось прочитать снимок. Выберите JSON, созданный командой npm run activity.')
    } finally {
      wait(false)
    }
  }
  async function sync(e) {
    e.preventDefault()
    const repo = new FormData(e.currentTarget).get('repo')
    warn('')
    wait(true)
    try {
      await save(await collect(repo))
    } catch (err) {
      warn(
        err instanceof TypeError || err.name === 'TimeoutError'
          ? 'Нет связи с GitHub. Проверьте подключение и повторите.'
          : err.message,
      )
    } finally {
      wait(false)
    }
  }
  const types = ['Коммит', 'PR', 'Ревью']
  const names = [...new Set(git?.entries.map((x) => x.user || '') || [])]
  return (
    <>
      {manage ? (
        <div className="block card job">
          <h2 className="inline">
            <GitPullRequest />
            Открытый репозиторий
          </h2>
          <form onSubmit={sync}>
            <label>
              Адрес GitHub
              <input
                name="repo"
                required
                defaultValue={git?.repo || ''}
                placeholder="owner/repository"
              />
            </label>
            <div className="inline wrap">
              <button className="accent" disabled={busy}>
                <RefreshCw />
                {busy ? 'Загрузка…' : 'Получить активность'}
              </button>
              {git && (
                <button type="button" className="plain" disabled={busy} onClick={() => save(null)}>
                  Отвязать
                </button>
              )}
            </div>
          </form>
          <details>
            <summary>Импорт снимка из файла</summary>
            <p>
              Если браузер не подключается к API, выполните в папке react-app команду{' '}
              <code>npm run activity -- owner/repository</code> и выберите полученный JSON.
            </p>
            <input
              aria-label="Снимок GitHub"
              type="file"
              accept=".json"
              onChange={importFile}
              disabled={busy}
            />
          </details>
          {error && (
            <p className="late" role="alert">
              {error}
            </p>
          )}
          <p>
            Только чтение. До 100 коммитов основной ветки и 10 последних обновлённых PR, до 100
            проверок каждого PR. Снимок обновляется по кнопке. Логин GitHub задаётся в разделе
            «Участники».
          </p>
        </div>
      ) : (
        <p className="card block">
          Настраивать репозиторий и обновлять активность могут лидер и координаторы.
        </p>
      )}
      {git && (
        <>
          <div className="block card">
            <h2>{git.repo}</h2>
            <small>Снимок от {dateTime(git.time)} · Не влияет на долю участия</small>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Автор</th>
                    <th>Коммиты</th>
                    <th>PR</th>
                    <th>Ревью</th>
                  </tr>
                </thead>
                <tbody>
                  {names.map((n) => (
                    <tr key={n}>
                      <td>
                        {
                          team.users.find((u) => n && u.github?.toLowerCase() === n.toLowerCase())
                            ?.name
                        }{' '}
                        {n ? '@' + n : 'Без привязки'}
                      </td>
                      {types.map((k) => (
                        <td key={k}>
                          {git.entries.filter((e) => e.type === k && (e.user || '') === n).length}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="block card">
            {git.entries.map((e, i) => (
              <a
                className="entry"
                key={i}
                href={e.url?.startsWith('https://github.com/') ? e.url : undefined}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink />
                <b>{e.type}</b> {e.user} · {e.title}
              </a>
            ))}
          </div>
        </>
      )}
    </>
  )
}
