import { Session } from './lib/session'
import Welcome from './pages/Welcome'
import Shared from './pages/Shared'
import { BookOpen, BarChart3, UserRoundSearch, Presentation, GitBranch } from 'lucide-react'
import { normalize, authors } from './lib/education'
import { Classroom } from './pages/Classroom'
import { Contribution } from './pages/Contribution'
import { Recruit } from './pages/Recruit'
import { GitPanel } from './pages/GitPanel'
import './school.css'
import { useEffect, useState, useRef } from 'react'
import {
  LayoutDashboard,
  FolderKanban,
  ListChecks,
  Users,
  Files,
  Search,
  ChevronsUpDown,
  Pencil,
  Plus,
  Menu,
  GraduationCap,
  Check,
} from 'lucide-react'
import { initialTeam, newTeam, uid, stages, day } from './data/team'
import { load, save, StaleData } from './lib/storage'
import { Avatar, Modal, Add, Dot } from './components/Kit'
import {
  PersonForm,
  ProjectForm,
  TaskForm,
  TaskDetails,
  FileForm,
  Attachment,
} from './components/Forms'
import Overview, { Projects, MyTasks, TaskRows } from './pages/Overview'
import Board from './pages/Board'
import HomePage from './pages/HomePage'

const pages = {
  overview: ['Обзор', LayoutDashboard],
  projects: ['Проекты', FolderKanban],
  tasks: ['Мои задачи', ListChecks],
  people: ['Участники', Users],
  files: ['Файлы', Files],
  study: ['Задания', BookOpen],
  score: ['Вклад и отчёт', BarChart3],
  recruiting: ['Поиск команды', UserRoundSearch],
  git: ['GitHub', GitBranch],
  teacher: ['Преподаватель', Presentation],
}
const titles = {
  team: 'Новая команда',
  person: 'Новый участник',
  project: 'Новый проект',
  task: 'Новая задача',
  details: 'Задача',
  profile: 'Выбор профиля',
  teams: 'Команды',
  files: 'Загрузить файлы',
  search: 'Поиск',
  remove: 'Удаление задачи',
}
export default function App() {
  const [account, enter] = useState(null)
  if (document.body.dataset.classroom !== 'yes' && !account) return <Welcome enter={enter} />
  return document.body.dataset.classroom === 'yes' ? (
    <Shared Workspace={Workspace} />
  ) : (
    <LocalApp account={account} exit={() => enter(null)} />
  )
}
function LocalApp({ account, exit }) {
  const revision = useRef(0)
  const saving = useRef(false)
  const [busy, wait] = useState(false)
  const [temporary, markTemporary] = useState(false)
  const [db, setDB] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    load(account.scope)
      .then((result) => {
        if (!active) return
        revision.current = result.revision
        setDB(
          normalize(
            result.data || [account.scope ? newTeam('Моя команда', account.name) : initialTeam()],
          ),
        )
      })
      .catch(() => {
        if (!active) return
        setDB(normalize([account.scope ? newTeam('Моя команда', account.name) : initialTeam()]))
        markTemporary(true)
      })
    return () => {
      active = false
    }
  }, [])
  if (!db) return <main className="empty">Загрузка TeamSync…</main>
  async function update(teams, school = db.school) {
    if (saving.current) return false
    saving.current = true
    wait(true)
    setError('')
    const data = { teams, school }
    try {
      if (!temporary) revision.current = await save(data, revision.current, account.scope)
      setDB(data)
      return true
    } catch (error) {
      setError(
        error instanceof StaleData
          ? 'В другой вкладке есть изменения. Скопируйте свой текст, обновите страницу и повторите действие.'
          : 'Не удалось сохранить изменения. Проверьте свободное место в браузере и повторите попытку.',
      )
      return false
    } finally {
      saving.current = false
      wait(false)
    }
  }
  return (
    <Session.Provider value={{ busy, error, clear: () => setError('') }}>
      {temporary && (
        <div className="warning" role="alert">
          Хранилище недоступно. Данные останутся только до обновления страницы.
        </div>
      )}
      {busy && <div className="saving">Сохранение…</div>}
      {error && (
        <div role="alert" className="warning">
          {error}
        </div>
      )}
      <div inert={busy}>
        <Workspace exit={exit} teams={db.teams} school={db.school} update={update} />
      </div>
    </Session.Provider>
  )
}

function Workspace({ teams, school, update, exit, shared = false }) {
  const latest = useRef(teams)
  latest.current = teams
  const [teamId, setTeamId] = useState(teams[0].id)
  const team = teams.find((t) => t.id === teamId) || teams[0]
  const [person, setPerson] = useState(null)
  const user = team.users.find((u) => u.id === person) || team.users[0]
  const [page, setPage] = useState('overview')
  const [projectId, setProjectId] = useState(null)
  const [menu, setMenu] = useState(false)
  const [modal, setModal] = useState({})
  const [query, setQuery] = useState('')
  const project = team.projects.find((p) => p.id === projectId)
  const task = team.tasks.find((t) => t.id === modal.id)
  const kind = modal.kind
  const match = (value) => value.toLowerCase().includes(query.trim().toLowerCase())
  function go(next, id = null) {
    setPage(next)
    setProjectId(id)
    setMenu(false)
    setModal({})
    window.scrollTo(0, 0)
  }
  function show(next, id) {
    if (next === 'task' && !team.projects.length) next = 'project'
    setMenu(false)
    setQuery('')
    setModal({ kind: next, id })
  }
  function switchTeam(id) {
    setTeamId(id)
    setPerson(null)
    go('overview')
  }
  function patch(changes) {
    if (latest.current !== teams) return false
    return update(teams.map((t) => (t.id === team.id ? { ...t, ...changes } : t)))
  }
  function put(key, item) {
    const list = team[key]
    return list.some((x) => x.id === item.id)
      ? list.map((x) => (x.id === item.id ? item : x))
      : [item, ...list]
  }
  function attach(files, project, task, entry) {
    return [
      ...files.map((file) => ({
        id: uid(),
        file,
        by: user.id,
        project,
        task,
        entry,
      })),
      ...team.files,
    ]
  }
  function record(t, text) {
    return [{ task: t.id, title: t.title, by: user.id, text }, ...team.log].slice(0, 60)
  }
  async function change(t, status, action, text = '', files = []) {
    const history = [
      ...t.history,
      { by: user.id, action, text, date: new Date().toLocaleString('ru') },
    ]
    if (
      await patch({
        tasks: put('tasks', {
          ...t,
          status,
          history,
          completed: status === 3 ? t.completed || day() : undefined,
        }),
        log: record(t, action),
        files: attach(files, t.project, t.id, t.history.length),
      })
    )
      show()
  }
  function move(t, status) {
    if (status === 2 || status === 3 || t.status === 2 || (t.status === 3 && status !== 1)) {
      show('details', t.id)
      return
    }
    change(t, status, stages[status])
  }
  const props = { team, user, show, go }
  const edu = {
    ...props,
    shared,
    teams,
    patch,
    school,
    saveSchool: (values, list = teams) => update(list, { ...school, ...values }),
  }
  return (
    <div className="layout">
      {menu && (
        <button className="shade" aria-label="Закрыть меню" onClick={() => setMenu(false)} />
      )}
      <aside className={menu ? 'open' : ''}>
        <button className="logo" onClick={() => go('overview')}>
          <svg width="33" height="33" viewBox="0 0 34 34" fill="none" aria-hidden="true">
            <rect width="34" height="34" rx="10" fill="#6056e9" />
            <path d="M7 9h20l-4 5H7zm6 7h10l-4 5h-6zm0 7h6l-4 4h-2z" fill="#fff" />
          </svg>
          TeamSync
        </button>
        <button className="switch" onClick={() => show('teams')}>
          <span>{team.name[0]}</span>
          <b>{team.name}</b>
          <ChevronsUpDown />
        </button>
        <nav className="primaryNav">
          {Object.entries(pages)
            .filter(([id]) => !shared || id !== 'teacher')
            .map(([id, [label, Icon]]) => (
              <button
                key={id}
                aria-current={page === id ? 'page' : undefined}
                onClick={() => go(id)}
              >
                <Icon />
                {label}
              </button>
            ))}
        </nav>
        <div className="asideLabel between">
          Проекты
          <button className="icon" aria-label="Новый проект" onClick={() => show('project')}>
            <Plus />
          </button>
        </div>
        <nav>
          {team.projects.map((p) => (
            <button
              key={p.id}
              aria-current={page === 'board' && p.id === projectId ? 'page' : undefined}
              onClick={() => go('board', p.id)}
            >
              <Dot color={p.color} />
              {p.name}
            </button>
          ))}
        </nav>
        <div className="bottom">
          <button className="sampleLink" onClick={() => go('sample')}>
            <GraduationCap />
            Трекер · Часть А
          </button>
          <button className="profile" onClick={() => show('profile')}>
            <Avatar user={user} />
            <div>
              <strong>{user.name}</strong>
              <small>{user.role}</small>
            </div>
            <ChevronsUpDown />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button className="icon burger" aria-label="Меню" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <span className="crumb">{team.name}　/　</span>
          <b>{pages[page]?.[0] || project?.name || 'Трекер задач'}</b>
          <button className="search" onClick={() => show('search')}>
            <Search />
            Поиск
          </button>
          <button aria-label="Выбрать профиль" onClick={() => show('profile')}>
            <Avatar user={user} />
          </button>
        </header>
        <main className="content" key={team.id + user.id}>
          {page === 'overview' && <Overview {...props} />}
          {(page === 'study' || page === 'teacher') && (
            <Classroom key={page} {...edu} teacher={page === 'teacher'} />
          )}
          {page === 'score' && <Contribution {...edu} selected={projectId} />}
          {page === 'recruiting' && <Recruit {...edu} />}
          {page === 'git' && <GitPanel {...edu} selected={projectId} />}
          {page === 'projects' && <Projects {...props} />}
          {page === 'tasks' && <MyTasks {...props} />}
          {page === 'board' && !project && <Projects {...props} />}
          {page === 'board' && project && (
            <Board key={project.id} {...props} project={project} move={move} />
          )}
          {page === 'sample' && (
            <div className="sample">
              <HomePage />
            </div>
          )}
          {page === 'people' && (
            <>
              <div className="between heading">
                <h1>Участники</h1>
                <Add onClick={() => show('person')}>Добавить участника</Add>
              </div>
              <div className="card list">
                {team.users.map((u) => (
                  <button className="entry" key={u.id} onClick={() => show('person', u.id)}>
                    <Avatar user={u} />
                    <div>
                      <strong>{u.name}</strong>{' '}
                      {u.github && <span className="handle">@{u.github}</span>}
                      <small>
                        {u.role} · Открытых задач{' '}
                        {
                          team.tasks.filter((t) => authors(t).includes(u.id) && t.status !== 3)
                            .length
                        }
                      </small>
                    </div>
                    <Pencil />
                  </button>
                ))}
              </div>
            </>
          )}
          {page === 'files' && (
            <>
              <div className="between heading">
                <h1>Файлы</h1>
                <Add onClick={() => show(team.projects.length ? 'files' : 'project')}>
                  {team.projects.length ? 'Загрузить' : 'Новый проект'}
                </Add>
              </div>
              <div className="card list">
                {!team.files.length && (
                  <p className="empty">Здесь появятся файлы проектов и результаты задач.</p>
                )}
                {team.files.map((f) => (
                  <div className="fileRow" key={f.id}>
                    <Attachment item={f} />
                    <small>
                      {team.projects.find((p) => p.id === f.project)?.name} ·{' '}
                      {team.users.find((u) => u.id === f.by)?.name}
                    </small>
                    {f.task && (
                      <button className="plain" onClick={() => show('details', f.task)}>
                        К задаче
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="note">
                {shared
                  ? 'Общие файлы группы практикума.'
                  : 'Файлы доступны только в этом браузере на этом устройстве.'}
              </p>
            </>
          )}
        </main>
      </div>
      {kind && (
        <Modal
          key={kind}
          title={
            modal.id && ['task', 'project', 'person'].includes(kind)
              ? 'Редактирование'
              : titles[kind]
          }
          close={() => show()}
        >
          {kind === 'search' && (
            <>
              <input
                autoFocus
                type="search"
                placeholder="Проекты и задачи"
                aria-label="Проекты и задачи"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {team.projects
                .filter((p) => match(p.name))
                .map((p) => (
                  <button className="entry" key={p.id} onClick={() => go('board', p.id)}>
                    <Dot color={p.color} />
                    {p.name}
                  </button>
                ))}
              <TaskRows {...props} tasks={team.tasks.filter((t) => match(t.title))} />
            </>
          )}
          {kind === 'teams' && (
            <>
              {teams.map((t) => (
                <button className="entry" key={t.id} onClick={() => switchTeam(t.id)}>
                  {t.name}
                  {team.id === t.id && <Check />}
                </button>
              ))}
              <Add onClick={() => show('team')}>Новая команда</Add>
            </>
          )}
          {kind === 'profile' && (
            <>
              <p>
                {shared
                  ? 'Выберите участника команды.'
                  : 'Локальные профили для демонстрации работы команды.'}
              </p>
              {team.users.map((u) => (
                <button
                  key={u.id}
                  className="entry"
                  onClick={() => {
                    setPerson(u.id)
                    show()
                  }}
                >
                  <Avatar user={u} />
                  <div>
                    {u.name}
                    <small>{u.role}</small>
                  </div>
                  {u.id === user.id && <Check />}
                </button>
              ))}
              {exit && (
                <button className="outline" onClick={exit}>
                  Выйти на главную
                </button>
              )}
            </>
          )}
          {kind === 'team' && (
            <PersonForm
              isTeam
              submit={async (data) => {
                const created = newTeam(data.name, data.role)
                if (await update([...teams, created])) switchTeam(created.id)
              }}
            />
          )}
          {kind === 'person' && (
            <PersonForm
              member={team.users.find((u) => u.id === modal.id)}
              submit={async (data) => {
                if (
                  await patch({
                    users: modal.id ? put('users', data) : [...team.users, data],
                  })
                )
                  show()
              }}
            />
          )}
          {kind === 'project' && (
            <ProjectForm
              project={team.projects.find((p) => p.id === modal.id)}
              submit={async (p) => {
                if (await patch({ projects: put('projects', p) })) go('board', p.id)
              }}
            />
          )}
          {kind === 'task' && (
            <TaskForm
              {...props}
              task={task}
              project={projectId || team.projects[0].id}
              submit={async (t) => {
                if (
                  await patch({
                    tasks: put('tasks', t),
                    log: record(t, task ? 'Задача изменена' : 'Новая задача'),
                    files: team.files.map((f) =>
                      f.task === t.id ? { ...f, project: t.project } : f,
                    ),
                  })
                )
                  go('board', t.project)
              }}
            />
          )}
          {kind === 'files' && (
            <FileForm
              team={team}
              submit={async (id, files) => {
                if (await patch({ files: attach(files, id) })) show()
              }}
            />
          )}
          {kind === 'details' && task && (
            <TaskDetails
              {...props}
              task={task}
              change={change}
              edit={() => show('task', task.id)}
              remove={() => show('remove', task.id)}
            />
          )}
          {kind === 'remove' && task && (
            <>
              <p>Удалить «{task.title}» вместе с историей и вложениями?</p>
              <div className="inline">
                <button className="outline" onClick={() => show('details', task.id)}>
                  Отмена
                </button>
                <button
                  className="danger"
                  onClick={async () => {
                    if (
                      await patch({
                        tasks: team.tasks.filter((t) => t.id !== task.id),
                        log: team.log.filter((l) => l.task !== task.id),
                        files: team.files.filter((f) => f.task !== task.id),
                      })
                    )
                      show()
                  }}
                >
                  Удалить
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
