import { educational } from '../../projectType.mjs'
import { Invite } from '../components/Invites'
import { projectUsers } from '../lib/project'
import { useState } from 'react'
import { BookOpen, CalendarDays, Send, ArrowRight, GraduationCap } from 'lucide-react'
import { uid, day } from '../data/team'
import { dateTime, shortDate, last, stateOf, stats, snapshot, number } from '../lib/education'
import { Modal, Add } from '../components/Kit'
import { Attachment, FileInput, DueField } from '../components/Forms'

function CourseForm({ create }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        create({ id: uid(), name: f.get('name').trim(), teacher: f.get('teacher').trim() })
      }}
    >
      <label>
        Дисциплина
        <input required pattern=".*\S.*" name="name" maxLength="100" />
      </label>
      <label>
        Имя преподавателя
        <input name="teacher" required pattern=".*\S.*" maxLength="70" />
      </label>
      <button className="accent">Добавить дисциплину</button>
    </form>
  )
}

function JobForm({ course, teams, create }) {
  const [err, setErr] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const targets = teams
          .filter((t) => f.get(t.id))
          .map((t) => ({ team: t.id, project: f.get(t.id), versions: [] }))
        if (!f.get('brief').trim()) return setErr('Опишите требования задания.')
        if (!targets.length) return setErr('Выберите проект хотя бы одной команды.')
        create({
          id: uid(),
          title: f.get('title').trim(),
          brief: f.get('brief').trim(),
          due: f.get('due'),
          course: course.id,
          targets,
        })
      }}
    >
      <p>{course.name}</p>
      <label>
        Название задания
        <input name="title" required pattern=".*\S.*" maxLength="120" />
      </label>
      <label>
        Требования
        <textarea name="brief" required maxLength="3000" />
      </label>
      <DueField label="Дата сдачи задания" required initial={day(7)} />
      <fieldset>
        <legend>Проекты команд</legend>
        {teams.map((t) => (
          <label key={t.id}>
            {t.name}
            <select name={t.id} disabled={!t.projects.length}>
              <option value="">
                {t.projects.length ? 'Не выдавать' : 'Сначала создайте проект'}
              </option>
              {t.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      {err && (
        <p role="alert" className="late">
          {err}
        </p>
      )}
      <button className="accent">Выдать задание</button>
    </form>
  )
}

function Submission({ team, job, target, teacher, user, course, update }) {
  const [error, setError] = useState('')
  const status = stateOf(target),
    pending = status === 'На проверке'
  const project = team.projects.find((p) => p.id === target.project)
  function act(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget),
      text = f.get('text').trim()
    const versions = target.versions.slice()
    if (teacher) {
      const revise = e.nativeEvent.submitter?.value === 'return'
      if (revise && !text) return setError('Напишите, что нужно исправить.')
      versions[versions.length - 1] = {
        ...last(target),
        feedback: text,
        grade: revise ? null : Number(f.get('grade')),
        reviewed: new Date().toISOString(),
      }
    } else {
      const files = f.getAll('files').filter((x) => x.name)
      for (const id of f.getAll('existing')) {
        const asset = team.files.find((x) => x.id === id && x.project === project.id)
        if (asset) files.push(asset.file)
      }
      const link = f.get('link').trim()
      if (!text && !files.length && !link)
        return setError('Нужны описание результата, ссылка или файл.')
      versions.push({
        by: user.name,
        time: new Date().toISOString(),
        text,
        link,
        files,
        snapshot: snapshot(team, project.id),
      })
    }
    setError('')
    update(versions)
  }
  return (
    <div className="details">
      <strong>
        {team.name} · {project.name}
      </strong>
      <h3>{job.title}</h3>
      <p>{job.brief}</p>
      <small>
        Сдать до {shortDate(job.due)} · {status}
      </small>
      {target.versions.map((v, i) => (
        <article key={i}>
          <strong>
            Версия {i + 1} · {v.by}
          </strong>
          <small>{dateTime(v.time)}</small>
          <p>{v.text}</p>
          {v.link && (
            <a href={v.link} rel="noreferrer" target="_blank">
              {v.link}
            </a>
          )}
          {v.files.map((file, j) => (
            <div key={j}>
              <Attachment item={{ file }} />
            </div>
          ))}
          <details>
            <summary>Вклад на момент сдачи</summary>
            {v.snapshot.rows.map((r, j) => (
              <p key={j}>
                {r.name} · {number(r.share)}%
              </p>
            ))}
            {v.snapshot.tasks.map((t, j) => (
              <small key={j}>
                {t.status === 3 ? '✓' : '○'} {t.title} · {t.people}
              </small>
            ))}
          </details>
          {v.reviewed && (
            <div className="feedback">
              <b>{v.grade ? 'Оценка · ' + v.grade : 'На доработку'}</b>
              <p>{v.feedback}</p>
              <small>
                {course.teacher} · {dateTime(v.reviewed)}
              </small>
            </div>
          )}
        </article>
      ))}
      {(teacher ? pending : !pending && status !== 'Оценено') && (
        <form onSubmit={act}>
          <label>
            {teacher ? 'Отзыв преподавателя' : 'Описание результата'}
            <textarea name="text" maxLength="4000" />
          </label>
          {teacher ? (
            <label>
              Оценка
              <select name="grade">
                {[5, 4, 3, 2].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                Ссылка на работу
                <input
                  type="url"
                  maxLength={2048}
                  pattern="https?://.+"
                  name="link"
                  placeholder="https://…"
                />
              </label>
              {!!team.files.some((f) => f.project === project.id) && (
                <fieldset>
                  <legend>Приложить из проекта</legend>
                  {team.files
                    .filter((f) => f.project === project.id)
                    .map((f) => (
                      <label className="choice" key={f.id}>
                        <input type="checkbox" name="existing" value={f.id} />
                        {f.file.name} ·{' '}
                        {team.tasks.find((t) => t.id === f.task)?.title || 'Материалы проекта'}
                      </label>
                    ))}
                </fieldset>
              )}
              <FileInput label="Добавить файлы с компьютера" />
            </>
          )}
          {error && (
            <p role="alert" className="late">
              {error}
            </p>
          )}
          <div className="inline wrap">
            {teacher ? (
              <>
                <button className="accent" value="grade">
                  Выставить оценку
                </button>
                <button className="outline" value="return">
                  На доработку
                </button>
              </>
            ) : (
              <button className="accent">
                <Send />
                Сдать работу
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
export function Classroom({
  team,
  user,
  teams,
  school,
  saveSchool,
  teacher,
  go,
  shared,
  remote,
  canInvite,
  projectFilter,
}) {
  const [stage, chooseStage] = useState('')
  const [filter, select] = useState('')
  const [dialog, set] = useState(null)
  const { courses, jobs } = school
  const studyTeams = teams
    .map((t) => ({ ...t, projects: t.projects.filter((p) => educational(t, p, school)) }))
    .filter((t) => t.projects.length)
  const available = courses.filter(
    (c) =>
      !c.team ||
      c.team === team.id ||
      teacher ||
      jobs.some((j) => j.course === c.id && j.targets.some((t) => t.team === team.id)),
  )
  const course =
    available.find((c) => c.id === filter) ||
    available.find((c) =>
      jobs.some(
        (j) =>
          j.course === c.id &&
          j.targets.some(
            (x) => x.team === team.id && (!projectFilter || x.project === projectFilter),
          ),
      ),
    ) ||
    available[0] ||
    courses[0]
  const records = jobs
    .filter((j) => j.course === course.id)
    .flatMap((job) =>
      job.targets
        .filter(
          (x) => (teacher || x.team === team.id) && (!projectFilter || x.project === projectFilter),
        )
        .map((target) => ({ job, target, group: teams.find((t) => t.id === target.team) })),
    )
  const visible = records
    .filter((r) => !stage || stateOf(r.target) === stage)
    .sort(
      (a, b) =>
        Number(stateOf(b.target) === 'На проверке') - Number(stateOf(a.target) === 'На проверке') ||
        a.job.due.localeCompare(b.job.due),
    )
  async function save(changes) {
    if (!(await saveSchool(changes))) return false
    set(null)
    chooseStage('')
    return true
  }
  function update(versions) {
    save({
      jobs: jobs.map((j) =>
        j.id !== dialog.job.id
          ? j
          : {
              ...j,
              targets: j.targets.map((x) => (x.team === dialog.group.id ? { ...x, versions } : x)),
            },
      ),
    })
  }
  return (
    <>
      <div className="between heading">
        <div>
          <h1>{teacher ? 'Проверка работ' : 'Сдача работ'}</h1>
          {!teacher && <p>Сдача работы не влияет на завершение проекта.</p>}
        </div>
        {teacher ? (
          <div className="inline wrap">
            <button className="outline" onClick={() => set('course')}>
              Новая дисциплина
            </button>
            {studyTeams.length ? (
              <Add onClick={() => set('job')}>Выдать задание</Add>
            ) : (
              <small>Пока нет учебных проектов</small>
            )}
          </div>
        ) : (
          !shared &&
          !remote && (
            <button className="outline" onClick={() => go('teacher')}>
              <GraduationCap />
              Режим преподавателя
            </button>
          )
        )}
      </div>
      {canInvite && !teacher && (
        <div className="card block invitePanel">
          <Invite team={team} teacher />
        </div>
      )}
      <div className="courseBox">
        <BookOpen size={32} />
        <div>
          <small>Дисциплина</small>
          <select
            aria-label="Дисциплина"
            value={course.id}
            onChange={(e) => {
              select(e.target.value)
              chooseStage('')
            }}
          >
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p>{course.teacher}</p>
        </div>
        <div className="courseNumbers">
          {['Ожидает сдачи', 'На проверке', 'Доработка', 'Оценено'].map((s) => (
            <div key={s}>
              <b>{records.filter((r) => stateOf(r.target) === s).length}</b>
              <small>{s}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="between sectionTitle">
        <h2>{teacher ? 'Очередь проверки' : 'Задания по дисциплине'}</h2>
      </div>
      <div className="toolbar">
        {['', 'Ожидает сдачи', 'На проверке', 'Доработка', 'Оценено'].map((s) => (
          <button
            key={s}
            className="outline"
            aria-pressed={stage === s}
            onClick={() => chooseStage(s)}
          >
            {s || 'Все'}
          </button>
        ))}
      </div>
      {!visible.length && (
        <p className="card empty">
          {stage
            ? 'Таких работ пока нет.'
            : teacher
              ? 'Выберите «Выдать задание» и укажите проект команды.'
              : 'Заданий пока нет. Преподаватель должен выбрать этот проект при выдаче работы.'}
        </p>
      )}
      {visible.map(({ job, target, group }) => {
        const project = group.projects.find((p) => p.id === target.project)
        const { accepted, tasks, rows } = stats(group, project.id)
        const state = stateOf(target),
          grade = last(target)?.grade
        return (
          <section className="card block job" key={job.id + group.id}>
            <div className="between wrap">
              <span className="small">
                {group.name} / {project.name}
              </span>
              <span
                className={
                  'badge ' +
                  { 'Ожидает сдачи': 's0', Доработка: 'p2', 'На проверке': 's2', Оценено: 's3' }[
                    state
                  ]
                }
              >
                {grade ? 'Оценка · ' + grade : state}
              </span>
            </div>
            <h2>{job.title}</h2>
            <p>{job.brief}</p>
            {last(target)?.feedback && (
              <div className="feedback">Отзыв · {last(target).feedback}</div>
            )}
            {last(target) && (
              <small>
                Версия {target.versions.length} · {last(target).by} · {dateTime(last(target).time)}
              </small>
            )}
            <div className="between wrap">
              <div className="inline wrap">
                <span className={'due ' + (!last(target) && day() > job.due ? 'late' : '')}>
                  <CalendarDays />
                  {shortDate(job.due)}
                </span>
                <small>
                  Задач выполнено {accepted.length} из {tasks.length}
                </small>
                <small>Версий · {target.versions.length}</small>
              </div>
              <div className="inline wrap">
                {!teacher && (
                  <button className="plain" onClick={() => go('board', project.id)}>
                    К проекту
                  </button>
                )}
                <button
                  className="accent"
                  disabled={!teacher && !projectUsers(group, project.id).includes(user)}
                  onClick={() => set({ job, target, group })}
                >
                  {teacher
                    ? state === 'На проверке'
                      ? 'Проверить'
                      : 'Подробнее'
                    : state === 'Доработка'
                      ? 'Исправить'
                      : !last(target)
                        ? 'Сдать работу'
                        : 'Моя сдача'}
                  <ArrowRight />
                </button>
              </div>
            </div>
            {teacher && (
              <details>
                <summary>Текущий вклад команды</summary>
                {rows.map((r) => (
                  <p key={r.user.id}>
                    {r.user.name} · {r.done.length} задач · {number(r.share)}%
                  </p>
                ))}
              </details>
            )}
          </section>
        )
      })}
      {dialog && (
        <Modal
          close={() => set(null)}
          title={
            dialog === 'course'
              ? 'Новая дисциплина'
              : dialog === 'job'
                ? 'Выдать задание'
                : teacher
                  ? 'Проверка работы'
                  : 'Сдача работы'
          }
        >
          {dialog === 'course' ? (
            <CourseForm
              create={async (c) => {
                if (await save({ courses: [c, ...courses] })) select(c.id)
              }}
            />
          ) : dialog === 'job' ? (
            <JobForm
              course={course}
              teams={studyTeams}
              create={(j) => save({ jobs: [j, ...jobs] })}
            />
          ) : (
            <Submission
              course={course}
              {...dialog}
              team={dialog.group}
              user={user}
              teacher={teacher}
              update={update}
            />
          )}
        </Modal>
      )}
    </>
  )
}
