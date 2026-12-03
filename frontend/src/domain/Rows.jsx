// Строки списков: пользователь, участник, отзыв, элемент модерации, пункт чек-листа, запись журнала, пост в админке.
import { useId, useState } from 'react'
import { go } from '../nav'
import { fmtDate, fmtDateTime, fullName, LABELS } from '../mock'
import { Avatar, Badge, Button, Chip, Dropdown, Row, StatusBadge } from '../ui'

// Роли, которые дают права над чужими данными — их админ проверяет особенно внимательно
const PRIVILEGED = ['teacher', 'staff', 'admin']

// «Просит роль» — бейдж заявки. Привилегированная роль подсвечена как «требует внимания».
export const RequestedRole = ({ user: u }) => (
  <Badge tone={PRIVILEGED.includes(u.requested_role) ? 'warn' : undefined} dash={PRIVILEGED.includes(u.requested_role)}>
    Просит: {LABELS.role[u.requested_role || u.role]}
  </Badge>
)

// Решение админа по заявке на аккаунт. Три исхода:
//   1) «Принять»                    → POST /api/users/:id/approve            (роль = та, что просили)
//   2) выбрать другую роль + «Подтвердить как …» → POST /api/users/:id/approve { role }
//   3) «Отклонить»                  → POST /api/users/:id/reject { reason }
// onApprove(role | null) и onReject() — в веб-версии это настоящие запросы к API; в скетче их нет.
export function RoleDecision({ user: u, compact, onApprove, onReject, busy }) {
  const requested = u.requested_role || u.role
  const [role, setRole] = useState(requested)
  const id = useId()
  const changed = role !== requested
  return (
    <div className={'role-decision' + (compact ? ' compact' : '')}>
      <label htmlFor={id} className="meta">Роль:</label>
      <select id={id} className="sel" value={role} onChange={e => setRole(e.target.value)} aria-label="Под какой ролью подтвердить">
        {Object.entries(LABELS.role).map(([v, l]) => <option key={v} value={v}>{l}{v === requested ? ' (просит)' : ''}</option>)}
      </select>
      <Button size="sm" loading={busy} onClick={() => onApprove?.(changed ? role : null)}>{changed ? `Подтвердить как «${LABELS.role[role]}»` : 'Принять'}</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => (onReject ? onReject() : go('a-moderation', 'reject'))}>Отклонить</Button>
    </div>
  )
}

// Пользователь в админке. Действия зависят от статуса (state machine аккаунта).
export function UserRow({ user: u, isMe }) {
  const actions = {
    pending: [<RoleDecision key="d" user={u} compact />],
    active: [<Button key="b" size="sm" variant="ghost" disabled={isMe}>Блок</Button>],
    blocked: [<Button key="u" size="sm" variant="ghost">Разблокировать</Button>],
    rejected: [<Button key="u" size="sm" variant="ghost">Вернуть</Button>],
    deleted: [],
  }[u.status]
  return (
    <Row
      avatar={<Avatar user={u} />}
      title={<>{fullName(u)} {isMe && <span className="meta">(это вы)</span>}</>}
      meta={<>{u.email}{u.status_reason && <> · {u.status_reason}</>}</>}
      side={<>
        {u.status === 'pending' ? <RequestedRole user={u} /> : <Badge>{LABELS.role[u.role]}</Badge>}
        <StatusBadge kind="user_status" value={u.status} />
        {actions}
        <Dropdown items={['Открыть карточку', 'Сменить роль', 'Задать временный пароль', '-', 'Удалить']} />
      </>}
    >
      <button className="link" style={{ display: 'inline', padding: 0, margin: 0, fontSize: 12 }} onClick={() => go('a-user', u.status)}>Карточка →</button>
    </Row>
  )
}

// Участник ивента (организатор)
export const RegistrationRow = ({ reg: r }) => (
  <Row
    title={<>{r.first_name} {r.last_name} {!r.has_account && <span className="meta">· без аккаунта</span>}</>}
    meta={<>{r.email}{r.phone && ' · ' + r.phone}{r.source && ' · откуда: ' + r.source}</>}
    side={<>
      <Chip on={!!r.checked_in_at}>{r.checked_in_at ? 'Пришёл' : 'Записан'}</Chip>
      {r.status === 'cancelled' && <Badge dash>Аннулирован</Badge>}
      <Button size="sm" variant="ghost">{r.checked_in_at ? 'Снять' : 'Отметить'}</Button>
      <Dropdown items={['Исправить имя / телефон', 'Передать в CRM', '-', 'Аннулировать билет (админ)', 'Удалить (админ)']} />
    </>}
  />
)

// Отзыв (видят только staff и admin)
export const FeedbackRow = ({ fb, admin }) => (
  <Row
    title={`Оценка ${fb.rating} из 5`}
    meta={<>{fb.event_title} · {fb.first_name} {fb.last_name} · {fmtDateTime(fb.created_at)}</>}
    side={admin && <Button size="sm" variant="danger">Удалить</Button>}
  >
    <div style={{ fontSize: 14, marginTop: 4 }}>{fb.text || <span className="meta">Без комментария</span>}</div>
  </Row>
)

// Элемент очереди модерации. kind: 'user' | 'post' | 'event'
export function ModerationRow({ kind, item }) {
  const title = kind === 'user' ? fullName(item) : kind === 'post' ? `${LABELS.post_type[item.type]} · ${item.author_name}` : item.title
  // Для ивента админ видит тип и автора: преподаватель или организатор прислал на проверку
  const meta = kind === 'user'
    ? <>{item.email} · сейчас: {LABELS.role[item.role]} · заявка {fmtDateTime(item.created_at)}</>
    : kind === 'post' ? item.text
      : <>{LABELS.event_kind[item.kind || 'event']} · {fmtDate(item.event_date, item.event_time)} · {item.place} · автор: {item.author_name}{item.author_role && ` (${LABELS.role[item.author_role]})`}</>
  // Для аккаунта — выбор роли (дропдаун) + Принять / Подтвердить как … / Отклонить
  if (kind === 'user') {
    return (
      <Row avatar={<Avatar user={item} />} title={<>{title} <RequestedRole user={item} /></>} meta={meta}>
        <RoleDecision user={item} />
      </Row>
    )
  }
  return (
    <Row
      title={title}
      meta={meta}
      side={<><Button size="sm">Одобрить</Button><Button size="sm" variant="ghost" onClick={() => go('a-moderation', 'reject')}>Отклонить</Button></>}
    />
  )
}

// Пункт чек-листа: галочка + текст + удалить
export const ChecklistItemRow = ({ item }) => (
  <label className="row" style={{ cursor: 'pointer' }}>
    <input type="checkbox" className="tick-box" defaultChecked={item.done} />
    <span className="main n" style={{ fontWeight: item.done ? 500 : 800, textDecoration: item.done ? 'line-through' : 'none' }}>{item.text}</span>
    <Dropdown items={['Переименовать', 'Выше', 'Ниже', '-', 'Удалить пункт']} />
  </label>
)

// Запись журнала действий
export const AuditRow = ({ entry: a }) => (
  <Row
    title={<span className="mono" style={{ fontSize: 13 }}>{a.action}</span>}
    meta={<>{a.actor_name || 'Система / гость'} · {a.entity}{a.entity_id && ' #' + a.entity_id}{Object.keys(a.details).length > 0 && ' · ' + JSON.stringify(a.details)}</>}
    side={<span className="meta">{fmtDateTime(a.created_at)}</span>}
  />
)

// Пост в списке управления (организатор / админ)
export function PostManageRow({ post: p, admin }) {
  return (
    <Row
      title={<>{LABELS.post_type[p.type]}{p.pinned && ' · закреплён'}{p.students_only && ' · студентам'}</>}
      meta={p.text.length > 90 ? p.text.slice(0, 90) + '…' : p.text}
      side={<>
        <StatusBadge kind="post_status" value={p.status} />
        {admin && p.status === 'pending' && <Button size="sm">Одобрить</Button>}
        {admin && p.status === 'published' && <Button size="sm" variant="ghost">{p.pinned ? 'Открепить' : 'Закрепить'}</Button>}
        {admin && p.status === 'published' && <Button size="sm" variant="ghost">Скрыть</Button>}
        {admin && p.status === 'hidden' && <Button size="sm" variant="ghost">Вернуть</Button>}
        <Button size="sm" variant="ghost" onClick={() => go('s-post-form', 'edit')}>Править</Button>
        <Button size="sm" variant="danger">Удалить</Button>
      </>}
    >
      {p.review_note && <div className="meta" style={{ marginTop: 4 }}>Модератор: {p.review_note}</div>}
    </Row>
  )
}
