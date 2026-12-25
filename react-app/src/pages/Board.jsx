import { Card } from '@consta/uikit/Card'
import { authors } from '../lib/education'
import { useState } from 'react'
import { Trash2, ArrowLeft, Pencil, MessageSquare, GripVertical, CalendarDays } from 'lucide-react'
import { stages, priorities, dateLabel } from '../data/team'
import { Avatar, Add, Due, Dot } from '../components/Kit'

const normalize = (text) => text.toLowerCase().replaceAll('ё', 'е')

export default function Board({ project, team, go, show, move, changePriority }) {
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

  function resetFilters() {
    setQuery('')
    setOwner('')
    setPriority('')
  }
  return (
    <>
      <button className="plain" onClick={() => go('projects')}>
        <ArrowLeft />
        Все проекты
      </button>
      <div className="between heading">
        <div>
          <h1>{project.name}</h1>
          <p>{project.description}</p>
        </div>
        <Add onClick={() => show('task')}>Новая задача</Add>
      </div>
      <div className="toolbar">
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
          {team.users.map((u) => (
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
      </div>
      <div className="toolbar">
        <span role="status">
          Показано задач — {visible.length} из {tasks.length}
        </span>
        {filtered && (
          <button className="plain" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        )}
        <button className="outline" onClick={() => show('project', project.id)}>
          <Pencil />
          Изменить проект
        </button>
        <button className="outline" onClick={() => go('score', project.id)}>
          Вклад и отчёт
        </button>
        <button className="plain" onClick={() => go('git', project.id)}>
          GitHub
        </button>
        <span className="due">
          <CalendarDays />
          {project.due ? 'Срок проекта · ' + dateLabel(project.due) : 'Срок проекта не задан'}
        </span>
      </div>
      {filtered && visible.length === 0 && (
        <p className="boardHelp">Совпадений нет. Измените запрос или сбросьте фильтры.</p>
      )}
      <p className="boardHelp">
        Перетащите задачу или выберите статус. Для сдачи и проверки откройте карточку задачи.
      </p>
      <div className="board">
        {stages.map((label, status) => {
          const column = visible.filter((t) => t.status === status)
          return (
            <section
              className="column"
              key={label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const t = visible.find((t) => t.id === e.dataTransfer.getData('text/plain'))
                if (t && t.status !== status) move(t, status)
              }}
            >
              <div className="colTitle">
                <Dot color={[3, 0, 2, 1][status]} />
                {label}
                <small>{column.length}</small>
              </div>
              {column.map((t) => (
                <Card
                  className="ticket card"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                  key={t.id}
                >
                  <div className="between priorityRow">
                    <button
                      type="button"
                      className={'priority p' + t.priority}
                      title={'Сменить приоритет на «' + priorities[(t.priority + 1) % 3] + '»'}
                      aria-label={'Изменить приоритет — ' + t.title + ', ' + priorities[t.priority]}
                      onClick={() => changePriority(t, (t.priority + 1) % 3)}
                    >
                      {priorities[t.priority]} ↻
                    </button>
                    <div className="inline">
                      <button
                        type="button"
                        className="deleteTask"
                        title="Удалить задачу"
                        aria-label={'Удалить задачу — ' + t.title}
                        onClick={() => show('remove', t.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                      <GripVertical />
                    </div>
                  </div>
                  <button onClick={() => show('details', t.id)}>
                    <strong>{t.title}</strong>
                    <div className="between">
                      <Due task={t} />
                      {!!t.history.length && (
                        <small className="inline">
                          <MessageSquare />
                          {t.history.length}
                        </small>
                      )}
                      <Avatar user={team.users.find((u) => u.id === t.owner)} />
                    </div>
                  </button>
                  <select
                    value={status}
                    aria-label={'Статус — ' + t.title}
                    onChange={(e) => move(t, +e.target.value)}
                  >
                    {stages.map((s, i) => (
                      <option
                        key={s}
                        value={i}
                        disabled={
                          (i === 3 && status !== 2 && status !== 3) ||
                          (status === 2 && i === 0) ||
                          (status === 3 && i !== 1 && i !== 3)
                        }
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
    </>
  )
}
