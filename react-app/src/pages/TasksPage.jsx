import TaskList from '../components/TaskList'
import TaskFilters from '../components/TaskFilters'
import TaskForm from '../components/TaskForm'
import DoneCounter from '../components/DoneCounter'
export default function TasksPage() {
  return (
    <>
      <h1>Трекер задач</h1>
      <TaskForm />
      <TaskFilters />
      <TaskList />
      <DoneCounter />
    </>
  )
}
