import { useState } from 'react'
import { Crown, ShieldCheck, UserRound, Pencil } from 'lucide-react'
import { Add, Avatar, Modal } from '../components/Kit'
import { Invite } from '../components/Invites'
import { authors } from '../lib/education'
import { roleOf, roleNames, roleDescriptions, changeRole } from '../lib/roles'

const icons = { member: UserRound, coordinator: ShieldCheck, leader: Crown }

function RoleDialog({ team, target, linked, patch, close }) {
  const current = roleOf(team, target.id)
  const [selected, select] = useState(current)
  const [confirmed, confirm] = useState(false)
  const [job, setJob] = useState(target.role)
  const own = current === 'leader'
  const transfer = !own && selected === 'leader'
  const disabled =
    !job.trim() ||
    (current === selected && job.trim() === target.role) ||
    (transfer && (!confirmed || !linked))
  async function save(e) {
    e.preventDefault()
    if (disabled) return
    const users = team.users.map((u) => (u.id === target.id ? { ...u, role: job.trim() } : u))
    if (
      await patch({ users, ...(current === selected ? {} : changeRole(team, target.id, selected)) })
    )
      close()
  }
  return (
    <Modal title="Роль в команде" close={close}>
      <form onSubmit={save} className="roleForm">
        <div className="roleTarget">
          <Avatar user={target} />
          <strong>{target.name}</strong>
        </div>
        <label>
          Роль в работе
          <input
            value={job}
            onChange={(e) => setJob(e.target.value)}
            required
            maxLength={100}
            placeholder="Введите свою роль"
          />
        </label>
        <div className="jobPills">
          {['Дизайнер', 'Разработчик', 'Аналитик', 'Тестировщик', 'Менеджер', 'Редактор'].map(
            (name) => (
              <button
                type="button"
                className="outline"
                aria-pressed={job === name}
                key={name}
                onClick={() => setJob(name)}
              >
                {name}
              </button>
            ),
          )}
        </div>
        <strong>Права доступа</strong>
        {own && (
          <small>Вы лидер. Чтобы передать руководство, откройте роли другого участника.</small>
        )}
        {!own &&
          Object.entries(icons).map(([id, Icon]) => {
            const unavailable = id === 'leader' && !linked
            return (
              <label key={id} className={'roleOption' + (selected === id ? ' chosen' : '')}>
                <input
                  type="radio"
                  name="access"
                  value={id}
                  checked={selected === id}
                  disabled={unavailable}
                  onChange={() => {
                    select(id)
                    confirm(false)
                  }}
                />
                <span>
                  <strong>
                    <Icon />
                    {roleNames[id]}
                  </strong>
                  <small>
                    {unavailable
                      ? 'Сначала подключите аккаунт. Откройте профиль участника и отправьте ему ссылку.'
                      : roleDescriptions[id]}
                  </small>
                </span>
              </label>
            )
          })}
        {transfer && (
          <label className="roleConsent">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />
            <span>
              Передаю руководство. Я стану координатором и больше не смогу назначать роли. Вернуть
              мне права сможет только новый лидер.
            </span>
          </label>
        )}
        <button className="accent" disabled={disabled}>
          {transfer ? 'Передать лидерство' : 'Сохранить роль'}
        </button>
      </form>
    </Modal>
  )
}

export default function People({
  go,
  guest,
  team,
  user,
  show,
  canInvite,
  connected,
  leader,
  patch,
}) {
  const [targetId, setTarget] = useState(null)
  const target = team.users.find((u) => u.id === targetId)
  const myRole = roleOf(team, user.id)
  return (
    <>
      <div className="between heading">
        <div>
          <h1>Команда</h1>
        </div>
        <div className="inline wrap">
          {leader && !guest && (
            <button className="outline" onClick={() => go('recruiting')}>
              Поиск команды
            </button>
          )}
          {leader && <Add onClick={() => show('person')}>Добавить участника</Add>}
        </div>
      </div>
      {canInvite && (
        <div className="card invitePanel">
          <Invite team={team} />
        </div>
      )}
      <div className="card list memberList">
        {team.users.map((u) => {
          const role = roleOf(team, u.id)
          const Icon = icons[role]
          const tasks = team.tasks.filter((t) => authors(t).includes(u.id) && t.status !== 3).length
          return (
            <div className="entry memberRow" key={u.id}>
              <Avatar user={u} />
              <div>
                <strong>
                  {u.name}
                  {user.id === u.id ? ' · Вы' : ''}
                </strong>{' '}
                {u.github && <span className="handle">@{u.github}</span>}
                <small>
                  {u.role !== 'Участник' && u.role + ' · '}Открытых задач — {tasks}
                  {canInvite && !connected?.includes(u.id) && ' · Нет аккаунта'}
                </small>
              </div>
              <span className={'accessBadge ' + role} title={roleDescriptions[role]}>
                <Icon />
                {roleNames[role]}
              </span>
              {leader && (
                <span className="memberActions">
                  <button className="outline" onClick={() => setTarget(u.id)}>
                    {role === 'leader'
                      ? 'Моя роль'
                      : role === 'member'
                        ? 'Назначить роль'
                        : 'Изменить роль'}
                  </button>
                  <button
                    className="icon"
                    title="Редактировать профиль"
                    aria-label={'Изменить профиль — ' + u.name}
                    onClick={() => show('person', u.id)}
                  >
                    <Pencil />
                  </button>
                </span>
              )}
            </div>
          )
        })}
      </div>
      {leader && target && (
        <RoleDialog
          team={team}
          target={target}
          linked={!canInvite || connected?.includes(target.id)}
          patch={patch}
          close={() => setTarget(null)}
        />
      )}
    </>
  )
}
