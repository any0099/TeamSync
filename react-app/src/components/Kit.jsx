import { Badge as Status } from '@consta/uikit/Badge'
import { Session } from '../lib/session'
import { useContext, useEffect, useRef } from 'react'
import { X, Plus, CalendarDays, ArrowUpRight, Check } from 'lucide-react'
import { colors, stages, dateLabel, day } from '../data/team'

export function Avatar({ user }) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
  return (
    <span
      className="avatar"
      title={user.name}
      style={{ '--shade': colors[user.id.charCodeAt(0) % colors.length] }}
    >
      {initials}
    </span>
  )
}
export function Modal({ title, close, children }) {
  const { busy, error, clear } = useContext(Session)
  const ref = useRef(null)
  const dismiss = () => {
    if (!busy) {
      clear?.()
      close()
    }
  }
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      aria-label={title}
    >
      <div inert={busy}>
        <div className="between modalhead">
          <h2>{title}</h2>
          <button className="icon" aria-label="Закрыть" onClick={dismiss}>
            <X />
          </button>
        </div>
        {children}
      </div>
      {(busy || error) && (
        <div className="saveStatus" role={busy ? 'status' : 'alert'}>
          {busy ? 'Сохранение…' : error}
        </div>
      )}
    </dialog>
  )
}
export const Add = ({ onClick, children }) => (
  <button className="accent addButton" type="button" onClick={onClick}>
    <Plus size={18} aria-hidden="true" />
    {children}
  </button>
)
export const Dot = ({ color }) => <i style={{ background: colors[color] }} className="dot" />
export const Badge = ({ status }) => (
  <Status
    as="span"
    size="s"
    label={stages[status]}
    status={['normal', 'system', 'warning', 'success'][status]}
    view="tinted"
  />
)
export const Due = ({ task }) => (
  <span className={'due ' + (task.status !== 3 && task.due && task.due < day() ? 'late' : '')}>
    <CalendarDays />
    {dateLabel(task.due)}
  </span>
)

export function Cover({ color }) {
  const schemes = [
    ['#5446cf', '#807afa', '#b8bdff', '#dadcff'],
    ['#097662', '#2cb895', '#88e0bf', '#c7fae6'],
    ['#d25332', '#fa8352', '#ffbc80', '#ffe2ad'],
    ['#244898', '#437cec', '#92cafa', '#d8eaff'],
    ['#7f3889', '#bf60b0', '#eea7e4', '#fddbf8'],
  ]
  const [a, b, c, d] = schemes[color]
  return (
    <svg
      className="cover"
      viewBox="0 0 360 92"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="360" height="92" fill={b} />
      {color % 3 === 0 ? (
        <>
          <path d="M0 0H142L0 86Z" fill={a} />
          <path d="M0 92 179 0h110L110 92Z" fill={c} />
          <path d="M110 92 289 0l-51 92Z" fill={a} />
          <path d="M360 0 238 92h122Z" fill={d} />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M${i * 10 - 39} 92l179 -92`} stroke={d} fill="none" opacity=".6" />
          ))}
        </>
      ) : color % 3 === 1 ? (
        <>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx="93" cy="106" r={151 - i * 23} fill={[a, c, b, d, a, b][i]} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx="338" cy="-12" r={130 - i * 20} fill={[d, b, a, c, b, a][i]} />
          ))}
        </>
      ) : (
        <>
          <circle cx="266" cy="32" r="52" fill={d} />
          <path d="M0 55 Q60 -12 181 47 T360 42 V92H0Z" fill={c} />
          <path d="M0 78Q70 0 178 65 T360 32V92H0Z" fill={a} />
          <path d="M0 88Q80 13 209 92H0Z" fill={b} />
        </>
      )}
    </svg>
  )
}
export function ProjectCard({ project: p, tasks, open }) {
  const count = tasks.filter((t) => t.status === 3).length
  const percent = p.finish ? 100 : tasks.length ? Math.round((count * 100) / tasks.length) : 0
  return (
    <button className="project card" onClick={open}>
      <Cover color={p.color} />
      <div className="projectText">
        <div className="between">
          <b>{p.name}</b>
          <ArrowUpRight />
        </div>
        <p>
          {p.finish
            ? 'Завершён · ' + dateLabel(p.finish.date)
            : p.description || 'Открыть доску задач'}
        </p>
        <div className="between small">
          <span>
            Выполнено {count} из {tasks.length}
          </span>
          <strong>{percent}%</strong>
        </div>
        <progress style={{ '--bar': colors[p.color] }} value={percent} max="100" />
      </div>
    </button>
  )
}
export function ColorPicker({ value, choose }) {
  return (
    <div className="inline">
      {colors.map((color, i) => (
        <button
          type="button"
          className="swatch"
          style={{ background: color }}
          key={color}
          aria-label={'Цвет ' + (i + 1)}
          aria-pressed={i === value}
          onClick={() => choose(i)}
        >
          {i === value && <Check />}
        </button>
      ))}
    </div>
  )
}
