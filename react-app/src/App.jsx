import { Library, ReviewQueue } from './pages/ProjectHub'
import { projectUsers, withoutProject } from './lib/project'
import { Invite, JoinedTeams, Join } from './components/Invites'
import {
  Link,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import NotFound from './pages/NotFound'
import { Session } from './lib/session'
import Welcome from './pages/Welcome'
import Shared from './pages/Shared'
import { BookOpen, BarChart3, UserRoundSearch, Presentation, GitBranch } from 'lucide-react'
import { authors } from './lib/education'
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
import { newTeam, uid, stages } from './data/team'
import { useAuthStore } from './store/authStore'
import { useWorkspaceStore } from './store/workspaceStore'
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
  study: ['Сдача работ', BookOpen],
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
  profile: 'Профиль',
  teams: 'Команды',
  files: 'Загрузить файлы',
  search: 'Поиск',
  remove: 'Удаление задачи',
  removeProject: 'Удаление проекта',
}
const routes = {
  ...Object.fromEntries(Object.keys(pages).map((page) => [page, '/' + page])),
  board: '/projects/:projectId',
  details: '/tasks/:taskId',
  score: '/score/:projectId?',
  git: '/git/:projectId?',
  sample: '/sample',
}
function pathFor(page, id) {
  if (page === 'board') return '/projects/' + encodeURIComponent(id)
  return '/' + page + (id ? '/' + encodeURIComponent(id) : '')
}
export default function App() {
  const account = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  if (document.body.dataset.classroom === 'yes') return <Shared Workspace={Workspace} />
  const exit = () => {
    logout()
    navigate('/login', { replace: true })
  }
  return (
    <Routes>
      <Route path="/join" element={<Join />} />
      <Route
        path="/"
        element={account ? <Navigate replace to="/overview" /> : <Welcome mode="home" />}
      />
      <Route
        path="/login"
        element={account ? <Navigate replace to="/overview" /> : <Welcome mode="login" />}
      />
      <Route
        path="/register"
        element={account ? <Navigate replace to="/overview" /> : <Welcome mode="signup" />}
      />
      <Route element={<ProtectedRoute />}>
        {Object.entries(routes).map(([route, path]) => (
          <Route
            key={route}
            path={path}
            element={<LocalApp account={account} exit={exit} route={route} />}
          />
        ))}
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

function LocalApp({ account, exit, route }) {
  const db = useWorkspaceStore((s) => s.db)
  const busy = useWorkspaceStore((s) => s.busy)
  const temporary = useWorkspaceStore((s) => s.temporary)
  const error = useWorkspaceStore((s) => s.error)
  const clear = useWorkspaceStore((s) => s.clear)
  const open = useWorkspaceStore((s) => s.open)
  const reset = useWorkspaceStore((s) => s.reset)
  useEffect(() => {
    open(account)
    return reset
  }, [account, open, reset])
  if (!db && error)
    return (
      <main className="empty">
        <p role="alert">{error}</p>
        <button className="accent" onClick={() => open(account)}>
          Повторить
        </button>{' '}
        <button className="outline" onClick={exit}>
          Выйти
        </button>
      </main>
    )
  if (!db) return <main className="empty">Загрузка TeamSync…</main>
  return (
    <Session.Provider value={{ busy, error, clear, token: account.token }}>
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
        <Workspace exit={exit} route={route} />
      </div>
    </Session.Provider>
  )
}

function Workspace({
  route,
  teams: classTeams,
  school: classSchool,
  update: classUpdate,
  exit,
  shared = false,
}) {
  const db = useWorkspaceStore((s) => s.db)
  const remote = useWorkspaceStore((s) => s.account?.remote)
  const guest = useWorkspaceStore((s) => s.guest)
  const refreshMembers = useWorkspaceStore((s) => s.refreshMembers)
  const connected = useWorkspaceStore((s) => s.connected)
  const teacherMode = useWorkspaceStore((s) => s.teacher)
  const account = useWorkspaceStore((s) => s.account)
  const canInvite = remote && !shared && !guest
  const localUpdate = useWorkspaceStore((s) => s.update)
  const teams = shared ? classTeams : db.teams
  const school = shared ? classSchool : db.school
  const update = shared ? classUpdate : localUpdate
  const latest = useRef(teams)
  latest.current = teams
  const teamId = useWorkspaceStore((s) => s.teamId)
  const setTeamId = useWorkspaceStore((s) => s.selectTeam)
  const person = useWorkspaceStore((s) => s.person)
  const setPerson = useWorkspaceStore((s) => s.selectPerson)
  const addTask = useWorkspaceStore((s) => s.addTask)
  const editTask = useWorkspaceStore((s) => s.editTask)
  const setStatus = useWorkspaceStore((s) => s.setStatus)
  const removeTask = useWorkspaceStore((s) => s.removeTask)
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams()
  const [localPage, setPage] = useState('overview')
  const [localProject, setProjectId] = useState(null)
  const linked = teams.find((t) =>
    params.taskId
      ? t.tasks.some((x) => x.id === params.taskId)
      : t.projects.some((x) => x.id === params.projectId),
  )
  const team = linked || teams.find((t) => t.id === teamId) || teams[0]
  const user =
    team.users.find((u) => u.id === (remote ? guest || account?.person : person)) || team.users[0]
  const detail = team.tasks.find((t) => t.id === params.taskId)
  const page = shared ? localPage : route === 'details' ? 'board' : route
  const projectId = shared ? localProject : detail?.project || params.projectId
  useEffect(() => {
    if (linked && linked.id !== teamId) setTeamId(linked.id)
  }, [linked, teamId, setTeamId])
  const [menu, setMenu] = useState(false)
  const [popup, setPopup] = useState({})
  const modal =
    popup.key === location.key ? popup : detail ? { kind: 'details', id: detail.id } : {}
  function setModal(value) {
    setPopup({ ...value, key: location.key })
  }
  const [query, setQuery] = useState('')
  const project = team.projects.find((p) => p.id === projectId)
  const task = team.tasks.find((t) => t.id === modal.id)
  const kind = modal.kind
  useEffect(() => {
    if (!remote || shared) return
    const refresh = () => {
      if (!document.hidden)
        refreshMembers(
          !document.querySelector('dialog[open]') &&
            !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName),
        ).catch(() => {})
    }
    refresh()
    const timer = setInterval(refresh, 4000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [remote, shared, page, kind, refreshMembers])
  const match = (value) => value.toLowerCase().includes(query.trim().toLowerCase())
  function go(next, id = null) {
    if (shared) {
      setPage(next)
      setProjectId(id)
    } else navigate(pathFor(next, id), { replace: route === 'details' })
    setMenu(false)
    setModal({})
    window.scrollTo(0, 0)
  }
  function show(next, id) {
    if (next === 'task' && !team.projects.some((p) => projectUsers(team, p.id).includes(user)))
      next = 'project'
    setMenu(false)
    setQuery('')
    if (!shared && next === 'details') {
      setPopup({})
      navigate('/tasks/' + encodeURIComponent(id), { replace: route === 'details' })
    } else if (!next && route === 'details') go('board', projectId)
    else setModal({ kind: next, id })
  }
  function switchTeam(id) {
    setTeamId(id)
    setPerson(null)
    go('overview')
  }
  function patch(changes, operation) {
    if (latest.current !== teams) return false
    return update(
      teams.map((t) => (t.id === team.id ? { ...t, ...changes } : t)),
      school,
      operation,
    )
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
        created: new Date().toISOString(),
      })),
      ...team.files,
    ]
  }
  const taskContext = { team, user, patch, attach }
  async function change(t, status, action, text = '', files = []) {
    if (await setStatus(taskContext, t, status, action, text, files)) show()
  }
  function move(t, status) {
    if (
      !authors(t).includes(user.id) ||
      t.status >= 2 ||
      status === 2 ||
      status === 3 ||
      t.status === 2 ||
      (t.status === 3 && status !== 1)
    ) {
      show('details', t.id)
      return
    }
    change(t, status, stages[status])
  }
  if (
    !shared &&
    !['remove', 'removeProject'].includes(kind) &&
    ((route === 'details' && !detail) || (params.projectId && !project))
  )
    return <NotFound />
  const restricted = (id) =>
    (guest && id === 'recruiting') || (remote && !teacherMode && id === 'teacher')
  if (restricted(page)) return <Navigate to="/overview" replace />
  const props = { team, user, show, go, canInvite, guest, remote, connected: connected[team.id] }
  const edu = {
    ...props,
    shared,
    teams,
    patch,
    school,
    saveSchool: (values, list = teams) => update(list, { ...school, ...values }),
  }
  if (teacherMode && remote)
    return (
      <main className="teacherShell">
        <div className="between wrap">
          <h2>TeamSync · {team.name}</h2>
          <div className="inline wrap">
            <span>{account.name}</span>
            <button className="outline" onClick={() => show('teams')}>
              Команды
            </button>
            <button className="plain" onClick={exit}>
              Выйти
            </button>
          </div>
        </div>
        <Classroom {...edu} teacher />
        {kind === 'teams' && (
          <Modal title="Команды" close={() => show()}>
            <JoinedTeams guest={guest} />
          </Modal>
        )}
      </main>
    )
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
            .filter(([id]) => (!shared || id !== 'teacher') && !restricted(id))
            .map(([id, [label, Icon]]) =>
              shared ? (
                <button
                  key={id}
                  onClick={() => go(id)}
                  aria-current={page === id ? 'page' : undefined}
                >
                  <Icon />
                  {label}
                </button>
              ) : (
                <Link
                  to={pathFor(id)}
                  key={id}
                  aria-current={page === id ? 'page' : undefined}
                  onClick={() => setMenu(false)}
                >
                  <Icon />
                  {label}
                </Link>
              ),
            )}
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
          <button aria-label="Открыть профиль" onClick={() => show('profile')}>
            <Avatar user={user} />
          </button>
        </header>
        <main className="content" key={team.id + user.id}>
          {page === 'overview' && (
            <>
              <ReviewQueue {...props} />
              <Overview {...props} />
            </>
          )}
          {(page === 'study' || page === 'teacher') && (
            <Classroom key={page} {...edu} teacher={page === 'teacher'} />
          )}
          {page === 'score' && <Contribution {...edu} selected={projectId} />}
          {page === 'recruiting' && <Recruit {...edu} />}
          {page === 'git' && <GitPanel {...edu} selected={projectId} />}
          {page === 'projects' && <Projects {...props} />}
          {page === 'tasks' && (
            <>
              <ReviewQueue {...props} />
              <MyTasks {...props} />
            </>
          )}
          {page === 'board' && !project && <Projects {...props} />}
          {page === 'board' && project && (
            <Board
              key={project.id}
              {...edu}
              project={project}
              move={move}
              changePriority={(task, priority) =>
                patch(
                  { tasks: team.tasks.map((t) => (t.id === task.id ? { ...t, priority } : t)) },
                  { method: 'PATCH', teamId: team.id, id: task.id, priority },
                )
              }
            />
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
                {!guest && <Add onClick={() => show('person')}>Добавить участника</Add>}
              </div>
              {canInvite && (
                <div className="card invitePanel">
                  <Invite team={team} />
                </div>
              )}
              <div className="card list">
                {team.users.map((u) => (
                  <button
                    className="entry"
                    key={u.id}
                    disabled={!!guest}
                    onClick={() => show('person', u.id)}
                  >
                    <Avatar user={u} />
                    <div>
                      <strong>{u.name}</strong>{' '}
                      {u.github && <span className="handle">@{u.github}</span>}
                      <small>
                        {u.role}{' '}
                        {canInvite && !connected[team.id]?.includes(u.id) && '· Нет аккаунта'} ·
                        Открытых задач{' '}
                        {
                          team.tasks.filter((t) => authors(t).includes(u.id) && t.status !== 3)
                            .length
                        }
                      </small>
                    </div>
                    {!guest && <Pencil />}
                  </button>
                ))}
              </div>
            </>
          )}
          {page === 'files' && <Library {...edu} />}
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
              {!guest &&
                teams.map((t) => (
                  <button className="entry" key={t.id} onClick={() => switchTeam(t.id)}>
                    {t.name}
                    {team.id === t.id && <Check />}
                  </button>
                ))}
              {remote && !shared && <JoinedTeams guest={guest} />}
              {!guest && <Add onClick={() => show('team')}>Новая команда</Add>}
            </>
          )}
          {kind === 'profile' && (
            <>
              <p>
                {guest
                  ? 'Ваш профиль в команде'
                  : shared
                    ? 'Выберите участника команды.'
                    : remote
                      ? 'Ваш профиль в команде'
                      : 'Локальные профили для демонстрации работы команды.'}
              </p>
              {team.users
                .filter((u) => !remote || u.id === user.id)
                .map((u) => (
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
                  Выйти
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
            <>
              {canInvite && modal.id && !connected[team.id]?.includes(modal.id) && (
                <div className="invitePanel">
                  <Invite team={team} person={modal.id} />
                </div>
              )}
              {canInvite && !modal.id && (
                <p className="note">
                  Здесь можно завести профиль вручную. Чтобы участник смог войти, откройте его
                  профиль после сохранения и отправьте ссылку для подключения.
                </p>
              )}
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
            </>
          )}
          {kind === 'removeProject' && project && (
            <>
              <h3>{project.name}</h3>
              <p>
                Будут удалены задачи ({team.tasks.filter((t) => t.project === project.id).length}),
                файлы ({team.files.filter((f) => f.project === project.id).length}), обсуждение и
                связанные сдачи (
                {school.jobs
                  .flatMap((j) => j.targets)
                  .filter((x) => x.team === team.id && x.project === project.id)
                  .reduce((a, x) => a + x.versions.length, 0)}
                ), включая оценки. Участники останутся в команде.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (e.currentTarget.elements.confirm.value !== project.name) return
                  const next = withoutProject(teams, school, team, project.id)
                  if (await update(next.teams, next.school)) go('projects')
                }}
              >
                <label>
                  Для удаления введите название проекта
                  <input
                    name="confirm"
                    required
                    autoComplete="off"
                    onInput={(e) =>
                      e.target.setCustomValidity(
                        e.target.value === project.name ? '' : 'Название не совпадает',
                      )
                    }
                  />
                </label>
                <div className="inline">
                  <button type="button" className="outline" onClick={() => show()}>
                    Отмена
                  </button>
                  <button className="danger">Удалить навсегда</button>
                </div>
              </form>
            </>
          )}
          {kind === 'project' && (
            <ProjectForm
              project={team.projects.find((p) => p.id === modal.id)}
              submit={async (p) => {
                if (!modal.id) p.members = team.users.map((u) => u.id)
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
                const saveTask = task ? editTask : addTask
                if (await saveTask(taskContext, t)) go('board', t.project)
              }}
            />
          )}
          {kind === 'files' && (
            <FileForm
              team={team}
              user={user}
              initial={modal.id}
              submit={async (id, files, related) => {
                if (await patch({ files: attach(files, id, related || undefined) })) show()
              }}
            />
          )}
          {kind === 'details' && task && (
            <TaskDetails
              {...props}
              task={task}
              change={change}
              edit={() => show('task', task.id)}
              remove={() => setModal({ kind: 'remove', id: task.id, fromDetails: true })}
            />
          )}
          {kind === 'remove' && task && (
            <>
              <p>Удалить «{task.title}» вместе с историей и вложениями?</p>
              <div className="inline">
                <button
                  className="outline"
                  onClick={() =>
                    modal.fromDetails ? setModal({ kind: 'details', id: task.id }) : show()
                  }
                >
                  Отмена
                </button>
                <button
                  className="danger"
                  onClick={async () => {
                    if (await removeTask(taskContext, task.id)) {
                      if (route === 'details') go('board', task.project)
                      else setModal({})
                    }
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
