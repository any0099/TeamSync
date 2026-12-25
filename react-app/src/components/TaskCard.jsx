import { Card } from '@consta/uikit/Card'
import { Text } from '@consta/uikit/Text'
import { Badge } from '@consta/uikit/Badge'
import { Button } from '@consta/uikit/Button'
import { Link } from 'react-router-dom'
import { useTasksStore } from '../store/tasksStore'
import { statuses, priorities } from '../data/mock'
const tones = { todo: 'normal', 'in-progress': 'warning', done: 'success' }
export default function TaskCard({ id, title, status, priority }) {
  const remove = useTasksStore((s) => s.removeTask)
  const change = useTasksStore((s) => s.setStatus)
  const saving = useTasksStore((s) => s.saving)
  return (
    <li className="task">
      <Card verticalSpace="m" horizontalSpace="m" border>
        <div className="row">
          <div className="taskTitle">
            <Link to={'/tasks/' + id}>
              <Text weight="bold">{title}</Text>
            </Link>
            <Text size="s" view="secondary">
              {priorities[priority]} приоритет
            </Text>
          </div>
          <Badge label={statuses[status]} status={tones[status]} />
          <Button
            size="s"
            view="secondary"
            disabled={saving}
            onClick={() => change(id, status === 'done' ? 'todo' : 'done')}
            label={status === 'done' ? 'Вернуть' : 'Завершить'}
          />
          <Button
            size="s"
            view="clear"
            disabled={saving}
            onClick={() => remove(id)}
            label="Удалить"
          />
        </div>
      </Card>
    </li>
  )
}
