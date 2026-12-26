import useBoardDrag from './useBoardDrag'
import ProjectSummary, { ProjectFinish, FinishNote } from './ProjectSummary'
import { Library, ProjectPeople, Thread } from './ProjectHub'
import { projectUsers, reviewBy } from '../lib/project'
import { Classroom } from './Classroom'
import { Card } from '@consta/uikit/Card'
import { TaskRows } from './Overview'
import { authors } from '../lib/education'
import { useState, useRef, useEffect } from 'react'
import {
  Trash2,
  Ellipsis,
  GitBranch,
  ChartPie,
  CheckCircle2,
  Undo2,
  Columns3,
  List,
  Pencil,
  MessageSquare,
  GripVertical,
  CalendarDays,
} from 'lucide-react'
import { stages, priorities, dateLabel } from '../data/team'
import { Avatar, Add, Due, Dot } from '../components/Kit'

const normalize = (text) => text.toLowerCase().replaceAll('ё', 'е')

export default function Board(props) {
  const { project, team, user, go, show, move, changePriority, leader, manage, school } = props
  const [tab, setTab] = useState(props.initialTab === 'chat' ? 'chat' : 'board')
  const members = projectUsers(team, project.id)
  const participating = !project.finish && members.includes(user)
  const jobs = school.jobs.filter((j) =>
    j.targets.some((x) => x.team === team.id && x.project === project.id),
  )
  const tabs = [
    ['summary', 'Обзор'],
    ['board', 'Задачи'],
    ['chat', 'Обсуждение'],
    ['files', 'Файлы'],
    ['members', 'Команда'],
    ...(project.kind === 'study' || jobs.length ? [['study', 'Учёба']] : []),
  ]

  const [actions, setActions] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const popup = useRef(null)
  useEffect(() => {
    if (!actions) return
    function dismiss(e) {
      if (!popup.current?.contains(e.target)) setActions(false)
    }
    function escape(e) {
      if (e.key === 'Escape') {
        setActions(false)
        popup.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [actions])
  const [list, setList] = useState(false)
  const [order, sort] = useState('due')
  const [owner, setOwner] = useState('')
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('')
  const tasks = team.tasks.filter((t) => t.project === project.id)
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  const filtered = owner !== '' || priority !== '' || words.length > 0
  const visible = tasks.filter((task) => {
    if (owner && !authors(task).includes(owner)) return false
    if (priority !== '' && task.priority !== Number(priority)) return false
    const text = normalize([task.title, task.description].join(' '))
    return words.every((word) => text.includes(word))
  })

  const drag = useBoardDrag(team, user, visible, move)
  function resetFilters() {
    setQuery('')
    setOwner('')
    setPriority('')
  }
  return (
    <>
      <div className="between heading boardTitle">
        <div>
          <h1>{project.name}</h1>
          <div className="projectFacts">
            <span>{project.kind === 'study' || jobs.length ? 'Учебный проект' : 'Проект'}</span>
            {project.due && (
              <span className="inline">
                <CalendarDays />
                До {dateLabel(project.due)}
              </span>
            )}
            {tasks.length > 0 && (
              <span>
                Готово {tasks.filter((t) => t.status === 3).length} из {tasks.length}
              </span>
            )}
          </div>
        </div>
        <div className="inline boardActions">
          {tab === 'board' && participating && <Add onClick={() => show('task')}>Новая задача</Add>}
          <div
            className="projectActions"
            ref={popup}
            onBlur={(e) => {
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setActions(false)
            }}
          >
            <button
              className="outline"
              aria-label="Действия проекта"
              aria-expanded={actions}
              onClick={() => setActions(!actions)}
            >
              <Ellipsis />
            </button>
            {actions && (
              <div className="actionPopup" onClick={() => setActions(false)}>
                {manage && !project.finish && (
                  <button onClick={() => show('project', project.id)}>
                    <Pencil />
                    Изменить проект
                  </button>
                )}
                <button onClick={() => go('score', project.id)}>
                  <ChartPie />
                  Вклад и отчёт
                </button>
                <button onClick={() => go('git', project.id)}>
                  <GitBranch />
                  GitHub
                </button>
                {leader && (
                  <button onClick={() => setFinishOpen(true)}>
                    {project.finish ? <Undo2 /> : <CheckCircle2 />}
                    {project.finish ? 'Вернуть в работу' : 'Завершить проект'}
                  </button>
                )}
                {leader && !project.finish && (
                  <button className="dangerLink" onClick={() => show('removeProject', project.id)}>
                    <Trash2 />
                    Удалить проект
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {finishOpen && <ProjectFinish {...props} dialog={finishOpen} open={setFinishOpen} />}
      {project.finish && <FinishNote {...props} />}
      <div className="projectTabs">
        {tabs.map(([id, label, n]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
            {n !== undefined && <small>{n}</small>}
          </button>
        ))}
      </div>
      {tab === 'summary' && <ProjectSummary {...props} />}
      {tab === 'members' && (
        <ProjectPeople
          {...props}
          manage={manage && !project.finish}
          leader={leader && !project.finish}
        />
      )}
      {tab === 'files' && <Library {...props} />}
      {tab === 'chat' && <Thread {...props} participating={participating} />}
      {tab === 'study' && <Classroom {...props} projectFilter={project.id} />}
      {tab === 'board' && (
        <>
          <div className="toolbar boardTools">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Поиск по доске"
              placeholder="Название или описание"
            />
            <select
              aria-label="Фильтр по исполнителю"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              <option value="">Все участники</option>
              {members.map((u) => (
                <option value={u.id} key={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Фильтр по приоритету"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="">Любой приоритет</option>
              {priorities.map((label, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </select>
            <div className="viewSwitch">
              <button
                aria-label="Канбан"
                title="Канбан"
                aria-pressed={!list}
                onClick={() => setList(false)}
              >
                <Columns3 />
              </button>
              <button
                aria-label="Список"
                title="Список"
                aria-pressed={list}
                onClick={() => setList(true)}
              >
                <List />
              </button>
            </div>
            {list && (
              <select
                aria-label="Сортировка задач"
                value={order}
                onChange={(e) => sort(e.target.value)}
              >
                <option value="due">По сроку</option>
                <option value="priority">По приоритету</option>
                <option value="status">По статусу</option>
              </select>
            )}
            {filtered && (
              <button className="plain" onClick={resetFilters}>
                Сбросить фильтры
              </button>
            )}
          </div>
          {filtered && visible.length === 0 && (
            <p className="boardHelp">Совпадений нет. Измените запрос или сбросьте фильтры.</p>
          )}
          {list ? (
            <section className="card list">
              <TaskRows
                tasks={[...visible].sort((a, b) =>
                  order === 'priority'
                    ? b.priority - a.priority
                    : order === 'status'
                      ? a.status - b.status
                      : (a.due || '9999').localeCompare(b.due || '9999'),
                )}
                team={team}
                show={show}
                withOwner
              />
            </section>
          ) : (
            <div className="board" ref={drag.board}>
              {drag.current && (
                <div className="dragNotice" role="status">
                  {drag.allowed.includes(drag.over)
                    ? 'Перенести → ' + stages[drag.over]
                    : 'Доступно · ' + drag.allowed.map((x) => stages[x]).join(' / ')}
                </div>
              )}
              {stages.map((label, status) => {
                const column = visible.filter((t) => t.status === status)
                return (
                  <section key={label} {...drag.column(status)}>
                    <div className="colTitle">
                      <Dot color={[3, 0, 2, 1][status]} />
                      {label}
                      <small>{column.length}</small>
                    </div>
                    {column.map((t) => (
                      <Card
                        className={'ticket card' + (drag.active === t.id ? ' dragging' : '')}
                        {...drag.card(t)}
                        key={t.id}
                      >
                        <div className="between priorityRow">
                          <button
                            type="button"
                            className={'priority p' + t.priority}
                            title={
                              'Сменить приоритет на «' + priorities[(t.priority + 1) % 3] + '»'
                            }
                            aria-label={
                              'Изменить приоритет — ' + t.title + ', ' + priorities[t.priority]
                            }
                            disabled={!participating}
                            onClick={() => changePriority(t, (t.priority + 1) % 3)}
                          >
                            {priorities[t.priority]}
                          </button>
                          <div className="inline">
                            {drag.targets(t).length > 0 && (
                              <span {...drag.grip(t)}>
                                <GripVertical />
                              </span>
                            )}
                          </div>
                        </div>
                        <button onClick={() => show('details', t.id)}>
                          <strong>{t.title}</strong>
                          {!!t.steps?.length && (
                            <small className="stepCount">
                              Чек-лист · {t.steps.filter((x) => x.done).length} из {t.steps.length}
                            </small>
                          )}
                          {status === 2 && (
                            <small className="reviewHint">
                              {reviewBy(team, t)?.id === user.id
                                ? 'Вам на проверку'
                                : 'Проверяет · ' + (reviewBy(team, t)?.name || 'не назначен')}
                            </small>
                          )}
                          <div className="between">
                            <Due task={t} />
                            {!!t.history.some((h) => !h.deleted) && (
                              <small className="inline">
                                <MessageSquare />
                                {t.history.filter((h) => !h.deleted).length}
                              </small>
                            )}
                            <Avatar user={team.users.find((u) => u.id === t.owner)} />
                          </div>
                        </button>
                        <select
                          value={status}
                          disabled={!drag.targets(t).length}
                          title={
                            drag.targets(t).length
                              ? 'Изменить статус'
                              : project.finish
                                ? 'Проект завершён'
                                : status >= 2
                                  ? 'Статус меняет проверяющий'
                                  : 'Статус меняют исполнитель и лидер'
                          }
                          aria-label={'Статус — ' + t.title}
                          onChange={(e) => move(t, +e.target.value)}
                        >
                          {stages.map((s, i) => (
                            <option
                              key={s}
                              value={i}
                              disabled={i !== status && !drag.targets(t).includes(i)}
                            >
                              {s}
                            </option>
                          ))}
                        </select>
                      </Card>
                    ))}
                    {!column.length && <p className="empty">Нет задач</p>}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}
