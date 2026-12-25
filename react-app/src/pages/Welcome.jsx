import { useNavigate } from 'react-router-dom'
import { Button } from '@consta/uikit/Button'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  GraduationCap,
  Layers,
  ChartPie,
  FileCheck2,
  Play,
  Users,
  Clock3,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { offline } from '../services/api'
import './welcome.css'

function Preview() {
  return (
    <div className="sampleBoard">
      <div className="boardHead">
        <span>
          <Layers size={20} /> Командный проект
        </span>
        <strong>DevPoint</strong>
      </div>
      <div className="boardLine">
        <b>Разработка сайта</b>
        <span>3 из 4 задач</span>
      </div>
      <div className="meter">
        <div />
      </div>
      {[
        'Собрать макет в Figma',
        'Сверстать доску задач',
        'Проверить фильтры',
        'Подготовить защиту',
      ].map((title, i) => (
        <div className="exampleTask" key={title}>
          <span className={i === 3 ? 'pending' : ''}>
            {i === 3 ? <Clock3 size={17} /> : <Check size={17} />}
          </span>
          {title}
          <b>{i % 2 ? 'АХ' : 'ВМ'}</b>
        </div>
      ))}
      <div className="boardLine">
        <span>
          <Users size={17} /> 2 участника
        </span>
        <strong>Готово на 75%</strong>
      </div>
    </div>
  )
}
export default function Welcome({ mode, inviteMode }) {
  const navigate = useNavigate()
  const busy = useAuthStore((s) => s.loading)
  const error = useAuthStore((s) => s.error)
  const warn = useAuthStore((s) => s.clearError)
  const signIn = useAuthStore((s) => s.signIn)
  const enter = useAuthStore((s) => s.login)
  const register = mode === 'signup',
    home = mode === 'home'
  function go(next) {
    if (!busy) {
      warn('')
      if (inviteMode && next !== 'home') return inviteMode(next)
      navigate({ home: '/', login: '/login', signup: '/register' }[next])
      window.scrollTo(0, 0)
    }
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    if ((await signIn(new FormData(e.currentTarget), register)) && !inviteMode)
      navigate('/overview', { replace: true })
  }
  return (
    <div className="welcome">
      <div className="guestBar">
        <button className="brandGuest" onClick={() => go('home')}>
          <svg width="35" height="35" viewBox="0 0 34 34">
            <rect width="34" height="34" rx="10" fill="#6056e9" />
            <path d="M7 9h20l-4 5H7zm6 7h10l-4 5h-6zm0 7h6l-4 4h-2z" fill="#fff" />
          </svg>
          TeamSync
        </button>
        {home ? (
          <div>
            <button onClick={() => go('login')}>Войти</button>
            <button className="guestPrimary" onClick={() => go('signup')}>
              Регистрация
            </button>
          </div>
        ) : (
          <button onClick={() => go('home')}>
            <ArrowLeft size={17} />
            На главную
          </button>
        )}
      </div>
      {home ? (
        <main className="guestMain">
          <div className="guestHero">
            <div>
              <span className="guestTag">
                <GraduationCap size={19} /> Для студенческих команд
              </span>
              <h1>
                Один проект.
                <br />
                <em>Одна команда.</em>
              </h1>
              <p>
                Распределяйте задачи, собирайте файлы и показывайте преподавателю, что сделал каждый
                участник.
              </p>
              <div className="guestActions">
                <button className="guestPrimary" onClick={() => go('signup')}>
                  Создать аккаунт <ArrowRight size={18} />
                </button>
                <button onClick={() => enter({ scope: '' })}>
                  <Play size={16} />
                  Открыть демо
                </button>
              </div>
            </div>
            <div className="guestArt">
              <Preview />
            </div>
          </div>
          <div className="guestFeatures">
            {[
              [Layers, 'Доска задач', 'Назначайте исполнителей и следите за сроками.'],
              [FileCheck2, 'Сдача работ', 'Сохраняйте версии файлов и получайте отзывы.'],
              [ChartPie, 'Вклад участников', 'Смотрите, кто за что отвечал, в общем отчёте.'],
            ].map(([Icon, title, desc]) => (
              <div key={title}>
                <Icon />
                <h2>{title}</h2>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </main>
      ) : (
        <main className="guestAuth">
          <form key={mode} onSubmit={submit}>
            <h1>{register ? 'Регистрация' : 'Вход в TeamSync'}</h1>
            <p>
              {inviteMode
                ? 'Вас пригласили в команду. Создайте аккаунт или войдите, чтобы принять приглашение.'
                : offline
                  ? 'Профиль хранится в этом браузере. Используйте учебный пароль.'
                  : register
                    ? 'Создайте аккаунт для работы в команде.'
                    : 'Войдите, чтобы продолжить работу над проектами.'}
            </p>
            {register && (
              <label>
                Имя и фамилия
                <input
                  required
                  name="name"
                  pattern=".*\S.*"
                  autoComplete="name"
                  maxLength={60}
                  placeholder="Алексей Петров"
                />
              </label>
            )}
            <label>
              {register || offline ? 'Электронная почта' : 'Логин или почта'}
              <input
                type={register || offline ? 'email' : 'text'}
                name="email"
                autoComplete={register ? 'email' : 'username'}
                required
                maxLength={254}
                placeholder={register || offline ? 'student@example.com' : 'Логин или почта'}
              />
            </label>
            <label>
              Пароль
              <input
                type="password"
                name="password"
                pattern={register ? '.*\\S.*' : undefined}
                title="Пароль не может состоять только из пробелов"
                required
                minLength={register ? 8 : 1}
                maxLength={128}
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Не менее 8 символов' : 'Введите пароль'}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <Button
              className="guestPrimary"
              type="submit"
              disabled={busy}
              label={busy ? 'Подождите…' : register ? 'Создать аккаунт' : 'Войти'}
            />
            <div>
              {register ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
              <button
                disabled={busy}
                type="button"
                onClick={() => go(register ? 'login' : 'signup')}
              >
                {register ? 'Войти' : 'Зарегистрироваться'}
              </button>
            </div>
          </form>
        </main>
      )}
    </div>
  )
}
