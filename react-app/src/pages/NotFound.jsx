import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <section className="missing">
      <strong>404</strong>
      <h1>Страница не найдена</h1>
      <Link to="/">На главную</Link>
    </section>
  )
}
