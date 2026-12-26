import {
  projectUsers,
  reviewBy,
  reviewers,
  withoutMessage,
  archived,
  hasOpenSteps,
} from '../lib/project'
import { authors, minutesSpent, workTime } from '../lib/education'
import { Invite } from './Invites'
import { Session } from '../lib/session'
import { readAttachment, uploadLimit } from '../lib/uploads'
import { useContext, useState } from 'react'
import { Paperclip, Download, Trash2 } from 'lucide-react'
import { ColorPicker, Avatar, Badge } from './Kit'
import { uid, priorities } from '../data/team'

export function DueField({ label, initial = '', required = false }) {
  function check(input) {
    input.setCustomValidity('')
    if (input.validity.badInput || input.validity.rangeOverflow || input.validity.rangeUnderflow)
      input.setCustomValidity('Введите существующую дату с 01.01.2000 по 31.12.2100.')
  }
  return (
    <label>
      {label}
      <input
        type="date"
        name="due"
        required={required}
        min="2000-01-01"
        max="2100-12-31"
        defaultValue={initial}
        onInput={(e) => check(e.currentTarget)}
        onInvalid={(e) => check(e.currentTarget)}
      />
    </label>
  )
}
function Field({ label, name, initial = '', required = false }) {
  return (
    <label>
      {label}
      <input
        name={name}
        defaultValue={initial}
        type="text"
        required={required}
        pattern={required ? '.*\\S.*' : undefined}
        maxLength={100}
      />
    </label>
  )
}
export function ProjectForm({ project: p, assigned, submit }) {
  const [color, setColor] = useState(p?.color ?? 0)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        submit({
          ...p,
          id: p?.id || uid(),
          kind: assigned ? 'study' : f.get('kind'),
          name: f.get('name').trim(),
          description: f.get('description').trim(),
          due: f.get('due'),
          color,
        })
      }}
    >
      <Field name="name" label="Название проекта" initial={p?.name} required />
      <label>
        Цель и описание
        <textarea name="description" maxLength={2000} defaultValue={p?.description} />
      </label>
      <div className="pair">
        <label>
          Тип проекта
          <select
            name="kind"
            disabled={assigned}
            defaultValue={assigned ? 'study' : (p?.kind ?? 'regular')}
          >
            <option value="regular">Обычный</option>
            <option value="study">Учебный</option>
          </select>
        </label>
        <DueField label="Завершить до" initial={p?.due} />
      </div>
      <small>
        {assigned
          ? 'У проекта есть учебное задание. Тип проекта закреплён.'
          : 'Преподаватель с приглашением видит только учебные проекты.'}
      </small>
      <span>Цвет обложки</span>
      <ColorPicker value={color} choose={setColor} />
      <button className="accent">{p ? 'Сохранить' : 'Создать проект'}</button>
    </form>
  )
}
export function PersonForm({ member, isTeam = false, ownerName, submit }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        submit({
          ...member,
          id: member?.id || uid(),
          github: data.get('github')?.trim() || '',
          name: data.get('name').trim(),
          role: data.get('role').trim(),
        })
      }}
    >
      <Field
        label={isTeam ? 'Название команды' : 'Имя участника'}
        name="name"
        initial={member?.name}
        required
      />
      <Field
        label={isTeam ? 'Имя лидера' : 'Роль в работе'}
        name="role"
        initial={isTeam ? ownerName : member?.role}
        required
      />
      {!isTeam && (
        <label>
          Логин GitHub (необязательно)
          <input
            maxLength={39}
            placeholder="username"
            name="github"
            defaultValue={member?.github}
            pattern="[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*"
            title="Буквы латиницы, цифры и одиночные дефисы между ними"
          />
        </label>
      )}
      <button className="accent">
        {isTeam ? 'Создать команду' : member ? 'Сохранить' : 'Добавить'}
      </button>
    </form>
  )
}
export function TaskForm({ task: t, project, team, user, submit, canInvite, initialDue }) {
  const projects = team.projects.filter((p) => !p.finish && projectUsers(team, p.id).includes(user))
  const [selected, select] = useState(
    t?.project || projects.find((p) => p.id === project)?.id || projects[0]?.id,
  )
  const members = projectUsers(team, selected)
  const [owner, setOwner] = useState(t?.owner || user.id)
  const [helpers, help] = useState(t?.helpers || [])
  const [steps, setSteps] = useState(t?.steps || [])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        submit({
          ...t,
          id: t?.id || uid(),
          ...data,
          title: data.title.trim(),
          description: data.description.trim(),
          priority: +data.priority,
          reviewer: '',
          steps: steps.map((x) => ({ ...x, title: x.title.trim() })),
          helpers: new FormData(e.currentTarget)
            .getAll('helpers')
            .filter((id) => id !== data.owner),
          status: t?.status ?? 0,
          history: t?.history || [],
        })
      }}
    >
      <Field label="Название задачи" name="title" initial={t?.title} required />
      <label>
        Описание
        <textarea name="description" defaultValue={t?.description} maxLength={2000} />
      </label>
      {projects.length === 1 ? (
        <input type="hidden" name="project" value={selected} />
      ) : (
        <label>
          Проект
          <select
            name="project"
            value={selected}
            onChange={(e) => {
              select(e.target.value)
              setOwner(user.id)
              help([])
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Исполнитель
        <select
          name="owner"
          value={owner}
          onChange={(e) => {
            setOwner(e.target.value)
            help(helpers.filter((id) => id !== e.target.value))
          }}
        >
          {members.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} · {u.role}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <DueField label="Выполнить до" initial={t?.due || initialDue} />
        <label>
          Приоритет
          <select name="priority" defaultValue={t?.priority ?? 1}>
            {priorities.map((title, i) => (
              <option key={title} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details
        className="moreTask"
        open={!!(t?.steps?.length || t?.helpers?.length)}
        onInvalidCapture={(e) => {
          e.currentTarget.open = true
        }}
      >
        <summary>Дополнительно</summary>{' '}
        {(members.length > 1 || canInvite) && (
          <fieldset>
            <legend>Соисполнители</legend>
            {members
              .filter((u) => u.id !== owner)
              .map((u) => (
                <label key={u.id} className="choice">
                  <input
                    type="checkbox"
                    name="helpers"
                    value={u.id}
                    checked={helpers.includes(u.id)}
                    onChange={(e) =>
                      help(
                        e.target.checked ? [...helpers, u.id] : helpers.filter((id) => id !== u.id),
                      )
                    }
                  />
                  {u.name}
                </label>
              ))}
            {canInvite && <Invite key={selected} team={team} project={selected} />}
          </fieldset>
        )}
        <fieldset className="stepEditor">
          <legend>Чек-лист</legend>
          {steps.map((x, i) => (
            <div className="inline" key={i}>
              <input
                aria-label={'Шаг ' + (i + 1)}
                required
                maxLength={160}
                pattern={'.*\\S.*'}
                value={x.title}
                placeholder="Что нужно сделать?"
                onChange={(e) =>
                  setSteps(steps.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)))
                }
              />
              <button
                type="button"
                className="icon"
                aria-label={'Удалить шаг ' + (i + 1)}
                onClick={() => setSteps(steps.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          {steps.length < 30 && (
            <button
              className="plain"
              type="button"
              onClick={() => setSteps([...steps, { title: '', done: false }])}
            >
              + Добавить шаг
            </button>
          )}
        </fieldset>
      </details>{' '}
      <button className="accent">{t ? 'Сохранить' : 'Создать задачу'}</button>
    </form>
  )
}

function sizeLabel(size) {
  return size < 1024
    ? size + ' Б'
    : size < 1048576
      ? Math.ceil(size / 1024) + ' КБ'
      : (size / 1048576).toFixed(1) + ' МБ'
}
export function FileInput({ label, required = false }) {
  const { token } = useContext(Session)
  const [files, choose] = useState([])
  const total = files.reduce((n, f) => n + f.size, 0)
  return (
    <>
      <label>
        {label}
        <input
          type="file"
          name="files"
          required={required}
          multiple
          onChange={(e) => choose([...e.target.files])}
        />
      </label>
      {(token || files.length > 0) && (
        <small className={token && total > uploadLimit ? 'late' : 'note'}>
          {files.length > 0 && 'Выбрано файлов — ' + files.length + ' (' + sizeLabel(total) + '). '}
          {token && 'До 50 МБ за одну отправку.'}
        </small>
      )}
    </>
  )
}
export function Attachment({ item: { file } }) {
  const { token } = useContext(Session)
  const [loading, wait] = useState(false)
  const [error, warn] = useState(false)
  async function download() {
    wait(true)
    warn(false)
    try {
      const blob = await readAttachment(file, token)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    } catch {
      warn(true)
    } finally {
      wait(false)
    }
  }
  return (
    <button
      type="button"
      className="attachment"
      disabled={loading}
      onClick={download}
      title={sizeLabel(file.size)}
    >
      <Paperclip />
      <span>
        {file.name}
        {loading && ' · Загрузка…'}
        {error && (
          <small role="alert" className="late">
            Файл недоступен. Повторить
          </small>
        )}
      </span>
      <Download />
    </button>
  )
}
export function FileForm({ team, submit, initial, user }) {
  const [selected, choose] = useState(initial)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        submit(data.get('project'), data.getAll('files'), data.get('task'))
      }}
    >
      <label>
        Проект
        <select name="project" value={selected} onChange={(e) => choose(e.target.value)}>
          {team.projects
            .filter((p) => !p.finish && projectUsers(team, p.id).includes(user))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Привязать к задаче
        <select key={selected} name="task">
          <option value="">Общие материалы проекта</option>
          {team.tasks
            .filter((t) => t.project === selected)
            .map((t) => (
              <option value={t.id} key={t.id}>
                {t.title}
              </option>
            ))}
        </select>
      </label>
      <FileInput label="Файлы" required />
      <button className="accent">Загрузить</button>
    </form>
  )
}

export function TaskDetails({
  team,
  task: t,
  edit,
  remove,
  change,
  user,
  manage,
  patch,
  toggleStep,
  intent,
}) {
  const reviewer = reviewBy(team, t)
  const leader = reviewBy(team)?.id === user.id
  const options = reviewers(team, t)
  const canSubmit =
    authors(t).includes(user.id) &&
    t.status < 2 &&
    !!options.length &&
    intent !== 'Завершить без проверки'
  async function erase(i) {
    if (!window.confirm('Удалить комментарий и его вложения? Учтённое время сохранится.')) return
    const history = t.history.map((h, n) => (n === i ? { ...h, text: '', deleted: true } : h))
    await patch({
      tasks: team.tasks.map((x) => (x.id === t.id ? { ...t, history } : x)),
      files: team.files.filter((f) => f.task !== t.id || f.entry !== i),
    })
  }
  const working = authors(t).includes(user.id)
  const checking = reviewer?.id === user.id
  const locked = archived(team, t.project)
  const pending = hasOpenSteps(t)
  const lastResult = t.history.findLast((h) =>
    ['Работа принята', 'Завершено лидером'].includes(h.action),
  )
  const member = projectUsers(team, t.project).includes(user)
  const [error, setError] = useState('')
  const owner = team.users.find((u) => u.id === t.owner)
  const files = team.files.filter((f) => f.task === t.id)
  function send(e) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const action = e.nativeEvent.submitter?.value || 'comment'
    const text = data.get('text').trim()
    const minutes = Number(data.get('minutes')) || undefined
    const upload = data.getAll('files').filter((file) => file.name)
    if (action === 'return' && !text) return setError('Укажите, что нужно доработать.')
    if (
      !['accept', 'return'].includes(action) &&
      !text &&
      !upload.length &&
      !(action === 'comment' && minutes)
    )
      return setError('Добавьте текст или прикрепите файл.')
    if (['submit', 'finish'].includes(action) && pending)
      return setError('Сначала отметьте все шаги чек-листа.')
    if (action === 'finish' && (!leader || !working)) return
    if (action === 'submit' && !canSubmit) return
    if (['accept', 'return'].includes(action) && (!checking || t.status !== 2))
      return setError('Принять результат может только проверяющий.')
    const next = { finish: 3, accept: 3, return: 1, submit: 2, comment: t.status }[action]
    const message = {
      finish: 'Завершено лидером',
      accept: working ? 'Завершено лидером' : 'Работа принята',
      return: 'Нужна доработка',
      submit: 'Результат на проверке',
      comment: 'Комментарий',
    }[action]
    change(
      t,
      next,
      message,
      text,
      upload,
      minutes,
      action === 'submit' ? data.get('assignedTo') || options[0].id : undefined,
    )
    setError('')
  }
  return (
    <div className="details">
      <div className="between">
        <Badge status={t.status} />
        {!intent && !locked && member && (manage || working) && t.status < 2 && (
          <button className="plain" onClick={edit}>
            Изменить
          </button>
        )}
      </div>
      <h3>{t.title}</h3>
      <p>{t.description}</p>
      <div className="inline">
        <Avatar user={owner} />
        {owner.name} · {priorities[t.priority]} приоритет
      </div>
      <p>
        {t.helpers?.length > 0 &&
          'Соисполнители — ' +
            team.users
              .filter((u) => t.helpers.includes(u.id))
              .map((u) => u.name)
              .join(', ')}
      </p>
      {minutesSpent([t]) > 0 && <small>Учтено времени · {workTime(minutesSpent([t]))}</small>}
      <p>Срок — {t.due ? new Date(t.due + 'T12:00').toLocaleDateString('ru') : 'не указан'}</p>
      {t.status === 3 && (
        <div className="reviewHint">
          {lastResult
            ? lastResult.action + ' · ' + team.users.find((u) => u.id === lastResult.by)?.name
            : 'Задача выполнена'}
        </div>
      )}
      {t.status === 2 && (
        <div className="reviewHint">
          {checking
            ? 'Результат ждёт вашего решения. Укажите замечания, чтобы вернуть задачу.'
            : reviewer
              ? 'Проверяет · ' + reviewer.name
              : 'Нужно добавить проверяющего в проект.'}
        </div>
      )}
      {intent === 'Сдать на проверку' && options.length === 1 && (
        <div className="reviewHint">Получатель — {options[0].name}</div>
      )}
      {!!t.steps?.length && (
        <fieldset className="taskSteps">
          <legend>
            Чек-лист · {t.steps.filter((x) => x.done).length} из {t.steps.length}
          </legend>
          {t.steps.map((x, i) => (
            <label className="choice" key={i}>
              <input
                type="checkbox"
                checked={x.done}
                disabled={locked || t.status >= 2 || !member || !(working || manage)}
                onChange={() => toggleStep(i)}
              />
              <span>{x.title}</span>
            </label>
          ))}
        </fieldset>
      )}
      {files
        .filter((f) => f.entry == null)
        .map((f) => (
          <Attachment key={f.id} item={f} />
        ))}
      {team.projects
        .find((p) => p.id === t.project)
        ?.messages?.filter((x) => x.task === t.id)
        .map((x) => (
          <article key={x.id}>
            <strong>Из обсуждения · {team.users.find((u) => u.id === x.by)?.name}</strong>
            <p>{x.body}</p>
            {!locked && member && x.by === user.id && (
              <button
                className="plain"
                onClick={() =>
                  window.confirm('Удалить сообщение из обсуждения?') &&
                  patch({ projects: withoutMessage(team, t.project, x.id) })
                }
              >
                Удалить сообщение
              </button>
            )}
          </article>
        ))}
      {!intent && working && t.status === 0 && (
        <button className="outline" onClick={() => change(t, 1, 'Начало работы')}>
          Взять в работу
        </button>
      )}
      {!locked && leader && t.status === 3 && (
        <button className="outline" onClick={() => change(t, 1, 'Задача открыта снова')}>
          Открыть снова
        </button>
      )}
      {t.history.map(
        (item, i) =>
          !item.deleted && (
            <article key={i}>
              <strong>
                {item.action}
                {item.minutes ? ' · ' + workTime(item.minutes) : ''}
              </strong>
              <small>
                {team.users.find((u) => u.id === item.by)?.name} {item.date}
              </small>
              <p>{item.text}</p>
              {!locked && member && item.action === 'Комментарий' && item.by === user.id && (
                <button className="plain" onClick={() => erase(i)}>
                  Удалить комментарий
                </button>
              )}
              {files
                .filter((f) => f.entry === i)
                .map((f) => (
                  <Attachment key={f.id} item={f} />
                ))}
            </article>
          ),
      )}
      {!locked && (member || checking) && (
        <form onSubmit={send}>
          <label>
            {intent
              ? t.status === 2
                ? 'Что нужно доработать?'
                : 'Добавьте результат или прикрепите файл'
              : 'Комментарий или результат'}
            <textarea name="text" maxLength={3000} placeholder="Текст, ссылка или замечания" />
          </label>
          <FileInput label="Прикрепить файлы" />
          {canSubmit && options.length > 1 && (
            <label>
              Проверяющий
              <select name="assignedTo">
                {options.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {working && t.status < 2 && (
            <details
              className="timeEntry"
              onInvalidCapture={(e) => {
                e.currentTarget.open = true
              }}
            >
              <summary>Учесть время</summary>
              <label>
                Затрачено минут
                <input
                  type="number"
                  inputMode="numeric"
                  name="minutes"
                  min="1"
                  max="1440"
                  step="1"
                  placeholder="Например, 45"
                />
              </label>
            </details>
          )}
          {error && (
            <strong className="late" role="alert">
              {error}
            </strong>
          )}
          <div className="inline wrap">
            {!intent && (
              <button className="outline" value="comment">
                Комментировать
              </button>
            )}
            {canSubmit && (
              <button className="accent" value="submit">
                Сдать на проверку
              </button>
            )}
            {working && leader && t.status < 2 && intent !== 'Сдать на проверку' && (
              <button className={canSubmit ? 'outline' : 'accent'} value="finish">
                Завершить без проверки
              </button>
            )}
            {checking && t.status === 2 && (
              <>
                <button className={intent ? 'accent' : 'outline'} value="return">
                  На доработку
                </button>
                {!intent && (
                  <button className="accent" value="accept">
                    {working ? 'Завершить без проверки' : 'Принять'}
                  </button>
                )}
              </>
            )}
          </div>
        </form>
      )}
      {!intent && !locked && (manage || (working && t.status < 2)) && (
        <button className="danger" onClick={remove}>
          <Trash2 />
          Удалить задачу
        </button>
      )}
    </div>
  )
}
