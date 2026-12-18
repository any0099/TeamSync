import { statuses, priorities } from '../data/mock.js'

export default function TaskCard({ title, status, priority }) {
  return (
    <li className="task">
      <div>
        <strong>{title}</strong>
        <small>{priorities[priority]} приоритет</small>
      </div>
      <span className={status}>{statuses[status]}</span>
    </li>
  )
}
