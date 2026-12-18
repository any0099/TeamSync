import { Session } from '../lib/session'
import { readAttachment } from '../lib/uploads'
import { useContext, useEffect, useState } from 'react'
import { FileText, Printer, ArrowLeft, ChevronRight } from 'lucide-react'
import { stats, weight, authors, shortDate, number, dateTime } from '../lib/education'
import { day, stages, colors } from '../data/team'
import { Avatar } from '../components/Kit'

export const ProjectPicker = ({ team, id, choose }) => (
  <select
    aria-label="Выбрать проект"
    className="picker"
    value={id}
    onChange={(e) => choose(e.target.value)}
  >
    {team.projects.map((p) => (
      <option key={p.id} value={p.id}>
        {p.name}
      </option>
    ))}
  </select>
)

export function Contribution({ team, school, selected, go, show }) {
  const [id, select] = useState(selected || team.projects[0]?.id)
  const [report, open] = useState(false)
  const project = team.projects.find((p) => p.id === id)
  if (!project)
    return (
      <button className="outline" onClick={() => go('projects')}>
        Сначала создайте проект
      </button>
    )
  const data = stats(team, id)
  const { rows, tasks, accepted, total } = data
  const chart = rows.reduce(
    (state, r, i) => {
      const start = state.sum
      state.sum += r.share
      if (r.share)
        state.colors.push(colors[i % colors.length] + ' ' + start + '% ' + state.sum + '%')
      return state
    },
    { sum: 0, colors: [] },
  )
  const jobs = school.jobs.filter((j) =>
    j.targets.some((x) => x.team === team.id && x.project === id),
  )
  if (report)
    return (
      <Report
        project={project}
        team={team}
        school={school}
        jobs={jobs}
        data={data}
        back={() => open(false)}
      />
    )
  return (
    <>
      <div className="between heading">
        <div>
          <h1>Вклад участников</h1>
          <p>Доля в принятых задачах проекта</p>
        </div>
        <div className="inline wrap">
          <ProjectPicker team={team} id={id} choose={select} />
          <button className="accent" onClick={() => open(true)}>
            <FileText />
            Сформировать отчёт
          </button>
        </div>
      </div>
      <div className="card block distribution">
        <div
          className="ring"
          style={{
            background: total ? 'conic-gradient(' + chart.colors.join(',') + ')' : '#e9ebf4',
          }}
        >
          <div>
            <b>{total}</b>
            <small>баллов принято</small>
          </div>
        </div>
        <section>
          <h2>{project.name}</h2>
          <p>
            Выполнено {accepted.length} из {tasks.length} задач
          </p>
          {rows.map((r, i) => (
            <div className="barrow" key={r.user.id}>
              <div className="between">
                <span>{r.user.name}</span>
                <b>{number(r.share)}%</b>
              </div>
              <progress value={r.share} max={100} style={{ '--bar': colors[i % colors.length] }} />
            </div>
          ))}
        </section>
      </div>
      <section className="card block">
        <h2>Расчёт по участникам</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Участник</th>
                <th>Назначено</th>
                <th>Принято</th>
                <th>Просрочено</th>
                <th>Баллы</th>
                <th>Доля</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user.id}>
                  <td>
                    <div className="inline">
                      <Avatar user={r.user} />
                      {r.user.name}
                    </div>
                  </td>
                  <td>{r.assigned.length}</td>
                  <td>{r.done.length}</td>
                  <td>{r.late}</td>
                  <td>{number(r.points)}</td>
                  <td>
                    <strong>{number(r.share)}%</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Баллы за принятую задачу делятся поровну между всеми исполнителями. Доля участника — его
          баллы от суммы по проекту. Просрочка видна отдельно. Оценку выставляет преподаватель.
        </p>
      </section>
      <section className="card block">
        <h2>Принятые задачи</h2>
        {!accepted.length && <p className="empty">Сначала примите результат на доске проекта.</p>}
        {accepted.map((t) => (
          <button className="entry" key={t.id} onClick={() => show('details', t.id)}>
            <div>
              <strong>{t.title}</strong>
              <small>
                {rows
                  .filter((r) => r.done.includes(t))
                  .map((r) => r.user.name)
                  .join(', ')}
              </small>
            </div>
            {weight(t)} б. / {authors(t).length} чел.
            <ChevronRight />
          </button>
        ))}
      </section>
      <button className="plain" onClick={() => go('git', id)}>
        Посмотреть активность GitHub <ChevronRight />
      </button>
    </>
  )
}

function ImageFile({ file, setReady }) {
  const done = () => setReady((prev) => new Set(prev).add(file))
  const { token } = useContext(Session)
  const [url, set] = useState('')
  useEffect(() => {
    const abort = new AbortController()
    let source
    readAttachment(file, token, AbortSignal.any([abort.signal, AbortSignal.timeout(60000)]))
      .then((blob) => {
        if (abort.signal.aborted) return
        source = URL.createObjectURL(blob)
        set(source)
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          set(null)
          done()
        }
      })
    return () => {
      abort.abort()
      if (source) URL.revokeObjectURL(source)
    }
  }, [file, token])
  if (url === '') return <p className="pendingImage">Загрузка изображения…</p>
  if (url === null) return <p className="late">Не удалось загрузить {file.name}</p>
  return (
    url && (
      <figure>
        <img
          src={url}
          alt={file.name}
          onLoad={done}
          onError={() => {
            set(null)
            done()
          }}
        />
        <figcaption>{file.name}</figcaption>
      </figure>
    )
  )
}
function TextLinks({ text }) {
  return (
    <p>
      {text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  )
}
function Report({ team, project, jobs, data, school, back }) {
  const [ready, setReady] = useState(() => new Set())
  const [group, setGroup] = useState('ИСТ-252т/2')
  const [schoolName, setSchool] = useState('')
  const [goal, setGoal] = useState(project.description)
  const [summary, setSummary] = useState('')
  const [teacher, setTeacher] = useState('')
  const { tasks, accepted, total, rows } = data
  const files = team.files.filter((f) => f.project === project.id)
  const versions = jobs.flatMap(
    (j) => j.targets.find((t) => t.team === team.id && t.project === project.id).versions,
  )
  const images = [...files.map((x) => x.file), ...versions.flatMap((v) => v.files)].filter((f) =>
    /^image\/(png|jpeg|webp)$/.test(f.type),
  )
  const loading = images.some((file) => !ready.has(file))
  const courses = [...new Set(jobs.map((j) => school.courses.find((c) => c.id === j.course).name))]
  return (
    <>
      <div className="between heading noprint">
        <button className="plain" onClick={back}>
          <ArrowLeft />К аналитике
        </button>
        <button className="accent" disabled={loading} onClick={() => window.print()}>
          <Printer />
          {loading ? 'Загрузка изображений…' : 'Печать / PDF'}
        </button>
      </div>
      <details className="block card noprint" open>
        <summary>Оформление отчёта</summary>
        <div className="pair">
          <label>
            Учебное заведение
            <input value={schoolName} onChange={(e) => setSchool(e.target.value)} />
          </label>
          <label>
            Группа
            <input value={group} onChange={(e) => setGroup(e.target.value)} />
          </label>
          <label>
            Преподаватель
            <input value={teacher} onChange={(e) => setTeacher(e.target.value)} />
          </label>
          <label>
            Цель проекта
            <input value={goal} onChange={(e) => setGoal(e.target.value)} />
          </label>
        </div>
        <label>
          Вывод
          <textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>
        <p className="note">
          Поля действуют для этого экспорта. В диалоге печати выберите «Сохранить как PDF». В отчёт
          попадут все изображения проекта и сдач в PNG, JPEG и WebP.
        </p>
      </details>
      <div className="paper">
        <div className="reportTitle">
          <b>{schoolName}</b>
          <p>{courses.join(' · ')}</p>
          <div>
            <p>ОТЧЁТ О КОМАНДНОМ ПРОЕКТЕ</p>
            <h1>{project.name}</h1>
          </div>
          <div>
            <h2>
              {team.name} {group && ' · ' + group}
            </h2>
            {team.users.map((u) => (
              <p key={u.id}>
                {u.name} — {u.role}
              </p>
            ))}
            {teacher && <p>Преподаватель · {teacher}</p>}
          </div>
          <p>{shortDate(day())}</p>
        </div>
        <h2>Цель и результаты</h2>
        <TextLinks text={goal || project.name} />
        {project.description !== goal && <TextLinks text={project.description} />}
        <p>
          Принято {accepted.length} из {tasks.length} задач. Суммарная сложность принятых задач —{' '}
          {total} б. Срок проекта — {shortDate(project.due)}.
        </p>
        <h2>Вклад команды</h2>
        {rows.map((r) => (
          <section key={r.user.id}>
            <strong>
              {r.user.name} · {number(r.share)}% · {number(r.points)} б.
            </strong>
            <p>
              {r.user.role} · Принято {r.done.length} из {r.assigned.length} · Просрочено {r.late}
            </p>
            <p>{r.done.map((t) => t.title).join(' · ')}</p>
          </section>
        ))}
        <small>
          Баллы за каждую принятую задачу разделены поровну между её исполнителями. Доля рассчитана
          по баллам всего проекта.
        </small>
        <h2>Этапы работы</h2>
        {stages.map((s, i) => (
          <div key={s}>
            <h3>
              {s} · {tasks.filter((t) => t.status === i).length}
            </h3>
            {tasks
              .filter((t) => t.status === i)
              .map((t) => (
                <section key={t.id}>
                  <strong>
                    {t.title} · {weight(t)} б.
                  </strong>
                  <p>
                    {rows
                      .filter((r) => r.assigned.includes(t))
                      .map((r) => r.user.name)
                      .join(', ')}{' '}
                    · {shortDate(t.due)}
                  </p>
                  {t.history
                    .filter((entry) => entry.action === 'Результат на проверке')
                    .map((entry, i) => (
                      <TextLinks key={i} text={entry.text} />
                    ))}
                </section>
              ))}
          </div>
        ))}
        {jobs.length > 0 && <h2>Учебные задания</h2>}
        {jobs.map((j) => (
          <div key={j.id}>
            <h3>{j.title}</h3>
            <p>{j.brief}</p>
            {j.targets
              .find((t) => t.team === team.id && t.project === project.id)
              .versions.map((v, i) => (
                <section key={i}>
                  <b>
                    Версия {i + 1} · {dateTime(v.time)} · {v.by}
                  </b>
                  <TextLinks text={v.text} />
                  {v.link && <TextLinks text={v.link} />}
                  <p>{v.files.map((f) => f.name).join(', ')}</p>
                  <p>
                    {v.grade ? 'Оценка · ' + v.grade : v.feedback ? 'Доработка' : 'На проверке'}{' '}
                    {v.feedback}
                  </p>
                </section>
              ))}
          </div>
        ))}
        {project.git && (
          <>
            <h2>Репозиторий</h2>
            <TextLinks text={'https://github.com/' + project.git.repo} />
            <p>
              Снимок {dateTime(project.git.time)} ·{' '}
              {['Коммит', 'PR', 'Ревью']
                .map((k) => k + ' — ' + project.git.entries.filter((x) => x.type === k).length)
                .join(' · ')}
            </p>
          </>
        )}
        {files.length > 0 && (
          <>
            <h2>Файлы проекта</h2>
            {files.map((f) => (
              <p key={f.id}>
                {f.file.name} · {team.users.find((u) => u.id === f.by)?.name}
              </p>
            ))}
          </>
        )}
        {images.map((file, i) => (
          <ImageFile key={file.__blob || i} file={file} setReady={setReady} />
        ))}
        {summary && (
          <>
            <h2>Вывод</h2>
            <TextLinks text={summary} />
          </>
        )}
      </div>
    </>
  )
}
