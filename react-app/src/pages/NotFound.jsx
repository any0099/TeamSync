import { Link } from 'react-router-dom'
import { Text } from '@consta/uikit/Text'
import { Card } from '@consta/uikit/Card'
export default function NotFound() {
  return (
    <main className="notFound">
      <Card horizontalSpace="2xl" verticalSpace="2xl" shadow>
        <strong>404</strong>
        <Text as="h1" size="2xl" weight="bold">
          Страница не найдена
        </Text>
        <Link to="/">На главную</Link>
      </Card>
    </main>
  )
}
