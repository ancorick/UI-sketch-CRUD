// Экраны админа: обзор, модерация (pending), пользователи, ивенты, контент, настройки, журнал.
import { useState } from 'react'
import { go } from '../nav'
import { auditLog, events, feedback, fmtDateTime, fullName, LABELS, overview, posts, users, viewer } from '../mock'
import {
  Actions, Avatar, BackLink, Badge, Button, Confirm, Crumbs, Empty, FormErrors, KeyValue, Modal, Note,
  Pager, Row, SearchInput, Section, Select, Skeleton, StatusBadge, Table, Tabs, Tiles, Toast,
} from '../ui'
import { StaffEventCard } from '../domain/Cards'
import { AuditRow, FeedbackRow, ModerationRow, PostManageRow, RoleDecision, UserRow } from '../domain/Rows'
import { useAuth } from '../auth'
import { LiveModeration, LiveUsers } from './live'
import { ReasonForm, SettingsForm, UserForm } from '../domain/Forms'

const me = viewer.admin

// ---------- Обзор ----------
export function AOverview({ variant }) {
  if (variant === 'loading') return <><h1 className="page">Обзор</h1><Skeleton lines={8} /></>
  const o = variant === 'clear' ? { ...overview, pending_users: 0, pending_posts: 0, pending_events: 0, draft_events: 0, blocked_users: 0 } : overview
  const alerts = [
    ['Аккаунтов ждут подтверждения', o.pending_users, 'a-moderation', 'users'],
    ['Постов на модерации', o.pending_posts, 'a-moderation', 'posts'],
    ['Ивентов на модерации', o.pending_events, 'a-moderation', 'events'],
    ['Черновиков ивентов', o.draft_events, 'a-events'],
    ['Опубликовано без описания', o.events_without_about, 'a-events'],
    ['Заблокированных аккаунтов', o.blocked_users, 'a-users', 'blocked'],
  ].filter(a => a[1] > 0)
  return (
    <>
      <h1 className="page">Обзор</h1>
      <p className="lead">Всё, чем управляет Event Hub, в одном месте.</p>
      <Tiles wide items={[[o.users, 'аккаунтов'], [o.guests_without_account, 'гостей без аккаунта'], [o.events, 'ивентов'], [o.registrations, 'регистраций'], [o.posts, 'постов'], [o.feedback, 'отзывов']]} />
      <Section>Что требует внимания</Section>
      {alerts.map(([t, n, to, v]) => (
        <Row key={t} title={`${t}: ${n}`} side={<Button size="sm" variant="ghost" onClick={() => go(to, v)}>Открыть</Button>} />
      ))}
      {!alerts.length && <Empty icon="✓" title="Всё разобрано">Нет заявок и постов на модерации.</Empty>}
      <Section>Последние действия</Section>
      {auditLog.slice(0, 4).map(a => <AuditRow key={a.id} entry={a} />)}
      <Button variant="ghost" onClick={() => go('a-audit')}>Весь журнал</Button>
    </>
  )
}

// ---------- Модерация: всё в статусе pending ----------
export function AModeration({ variant }) {
  if (useAuth()?.live) return <LiveModeration /> // веб-версия: живая очередь из базы
  const pendingUsers = users.filter(u => u.status === 'pending')
  const pendingPosts = posts.filter(p => p.status === 'pending')
  const pendingEvents = events.filter(e => e.status === 'pending')
  const initial = ['posts', 'events'].includes(variant) ? variant : 'users'
  const [tab, setTab] = useState(initial)
  const empty = variant === 'empty'
  const lists = {
    users: pendingUsers.map(u => <ModerationRow key={u.id} kind="user" item={u} />),
    posts: pendingPosts.map(p => <ModerationRow key={p.id} kind="post" item={p} />),
    events: pendingEvents.map(e => <ModerationRow key={e.id} kind="event" item={e} />),
  }
  return (
    <>
      <h1 className="page">Модерация</h1>
      <p className="lead">Всё, что ждёт решения: новые аккаунты, посты и ивенты преподавателей и организаторов.</p>
      <Tabs value={tab} onChange={setTab} items={[
        ['users', 'Аккаунты', empty ? 0 : pendingUsers.length],
        ['posts', 'Посты', empty ? 0 : pendingPosts.length],
        ['events', 'Ивенты', empty ? 0 : pendingEvents.length],
      ]} />
      {!empty && lists[tab]}
      {(empty || !lists[tab].length) && <Empty icon="✓" title="Очередь пуста">Новые заявки появятся здесь.</Empty>}
      {!empty && tab === 'users' && <Actions><Button size="sm" variant="ghost">Подтвердить всех ({pendingUsers.length})</Button></Actions>}
      <Note>Включить или выключить модерацию можно в «Настройках». Если выключить — новые аккаунты и посты будут сразу активны.</Note>
      {variant === 'reject' && (
        <Modal title="Отклонить заявку">
          <p className="meta" style={{ marginBottom: 12 }}>Карен Петросян · karen@mail.am</p>
          <ReasonForm label="Причина" yes="Отклонить" help="Человек увидит её при попытке входа" />
        </Modal>
      )}
    </>
  )
}

// ---------- Люди: R users ----------
export function AUsers({ variant }) {
  if (useAuth()?.live) return <LiveUsers /> // веб-версия: живой список из базы
  const filter = { pending: 'pending', blocked: 'blocked' }[variant]
  const list = variant === 'search-empty' ? [] : users.filter(u => !filter || u.status === filter)
  return (
    <>
      <h1 className="page">Люди</h1>
      <p className="lead">Аккаунты, роли и доступ.</p>
      <Button onClick={() => go('a-user-new')}>+ Добавить пользователя</Button>
      <div style={{ height: 12 }} />
      <SearchInput placeholder="Поиск по имени или почте" value={variant === 'search-empty' ? 'Ашот' : ''} />
      <div className="filters">
        <Select label="Роль" name="role" placeholder="Все роли" options={Object.entries(LABELS.role)} />
        <Select label="Статус" name="status" placeholder="Все, кроме удалённых" value={filter} options={Object.entries(LABELS.user_status)} />
      </div>
      <div style={{ height: 12 }} />
      {variant === 'loading' ? <Skeleton lines={8} /> : list.map(u => <UserRow key={u.id} user={u} isMe={u.id === me.id} />)}
      {variant === 'search-empty' && <Empty>Никого не нашли по запросу «Ашот».</Empty>}
      {list.length > 0 && <Pager page={1} pages={3} />}
    </>
  )
}

// ---------- Карточка пользователя: R / U / D user ----------
export function AUser({ variant }) {
  const byStatus = { pending: 5, blocked: 6 } // pending — Карен, просит роль «Преподаватель»
  const u = users[byStatus[variant] ?? 0]
  return (
    <>
      <Crumbs items={['Админка', 'Люди', fullName(u)]} />
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12 }}>
        <Avatar user={u} large />
        <div>
          <h1 className="page" style={{ margin: 0 }}>{fullName(u)}</h1>
          <div className="meta">{u.email}</div>
          <div style={{ marginTop: 6 }}><Badge>{LABELS.role[u.role]}</Badge><StatusBadge kind="user_status" value={u.status} /></div>
        </div>
      </div>
      {u.status === 'pending' && (
        <Note>
          <b>Ждёт подтверждения</b> с {fmtDateTime(u.created_at)}. Просит роль «{LABELS.role[u.requested_role]}», сейчас — «{LABELS.role[u.role]}».
          <RoleDecision user={u} />
        </Note>
      )}
      {u.status === 'blocked' && <Note><b>Заблокирован:</b> {u.status_reason}<Actions><Button size="sm" variant="ghost">Разблокировать</Button></Actions></Note>}
      <Tiles items={[[2, 'билетов'], [0, 'постов'], [u.last_login_at ? fmtDateTime(u.last_login_at) : '—', 'последний вход']]} />
      <Section>Данные</Section>
      <KeyValue k="Создан">{fmtDateTime(u.created_at)}</KeyValue>
      <KeyValue k="Подтверждён">{fmtDateTime(u.approved_at)}</KeyValue>
      <Section>Редактировать</Section>
      <UserForm user={u} />
      <Section>Доступ</Section>
      <Row title="Временный пароль" meta="Человек войдёт с ним и сменит в профиле" side={<Button size="sm" variant="ghost">Задать</Button>} />
      {u.status === 'active' && <Row title="Заблокировать" meta="Вход пропадёт сразу, билеты останутся" side={<Button size="sm" variant="danger">Блок</Button>} />}
      <Row title="Удалить пользователя" meta="Строка удалится, билеты останутся без привязки к аккаунту" side={<Button size="sm" variant="danger" onClick={() => go('a-user', 'delete')}>Удалить</Button>} />
      {variant === 'delete' && <Confirm title="Удалить пользователя?" text={`${u.email}. Его билеты останутся. Это нельзя отменить.`} />}
    </>
  )
}

// ---------- Новый пользователь: C user ----------
export function AUserNew({ variant }) {
  const errors = variant === 'errors' ? { first_name: 'Обязательное поле', email: 'Эта почта уже зарегистрирована', password: 'Минимум 6 символов' } : {}
  return (
    <>
      <BackLink to="a-users">Люди</BackLink>
      <h1 className="page">Новый пользователь</h1>
      <Note>Созданный админом аккаунт сразу активен (без модерации).</Note>
      {variant === 'errors' && <FormErrors />}
      <UserForm isNew errors={errors} />
    </>
  )
}

// ---------- Все ивенты (админ) ----------
export function AEvents({ variant }) {
  const list = variant === 'pending' ? events.filter(e => e.status === 'pending') : events
  return (
    <>
      <h1 className="page">Ивенты</h1>
      <p className="lead">Все ивенты Академии, включая черновики, модерацию и прошедшие.</p>
      <Button onClick={() => go('s-event-form', 'new')}>+ Создать ивент</Button>
      <div style={{ height: 14 }} />
      <div className="grid g3">{list.map(e => <StaffEventCard key={e.id} event={e} admin />)}</div>
    </>
  )
}

// ---------- Контент: посты и отзывы ----------
export function AContent({ variant }) {
  const [tab, setTab] = useState(variant === 'feedback' ? 'feedback' : 'posts')
  return (
    <>
      <h1 className="page">Контент</h1>
      <p className="lead">Модерация ленты и отзывов.</p>
      <Tabs value={tab} onChange={setTab} items={[['posts', 'Посты', posts.length], ['feedback', 'Отзывы', feedback.length]]} />
      {tab === 'posts' && (
        <>
          <Button variant="ghost" onClick={() => go('s-post-form', 'new')}>+ Написать пост</Button>
          <div style={{ height: 12 }} />
          {posts.map(p => <PostManageRow key={p.id} post={p} admin />)}
        </>
      )}
      {tab === 'feedback' && feedback.map(f => <FeedbackRow key={f.id} fb={f} admin />)}
      {variant === 'delete' && <Confirm title="Удалить пост из ленты?" text="Можно не удалять, а скрыть: тогда пост можно будет вернуть." yes="Удалить навсегда" />}
    </>
  )
}

// ---------- Настройки: R / U settings ----------
export const ASettings = ({ variant }) => (
  <>
    <h1 className="page">Настройки</h1>
    <p className="lead">Правила сайта. Изменения сразу видны гостям.</p>
    <SettingsForm />
    {variant === 'saved' && <Toast>Настройки сохранены</Toast>}
  </>
)

// ---------- Журнал действий: R audit_log ----------
export function AAudit({ variant }) {
  const rows = variant === 'empty' ? [] : auditLog
  return (
    <>
      <h1 className="page">Журнал действий</h1>
      <p className="lead">Кто, что и когда сделал. Журнал только читается: историю менять нельзя.</p>
      <div className="filters">
        <Select label="Сущность" name="entity" placeholder="Все" options={[['user', 'Пользователи'], ['event', 'Ивенты'], ['post', 'Посты'], ['registration', 'Билеты']]} />
        <Select label="Период" name="period" options={[['1', 'Сегодня'], ['7', '7 дней'], ['30', '30 дней']]} value="7" />
      </div>
      <div style={{ height: 12 }} />
      {rows.length ? (
        <Table rows={rows} columns={[
          { key: 'created_at', label: 'Когда', render: r => fmtDateTime(r.created_at) },
          { key: 'actor_name', label: 'Кто', render: r => r.actor_name || 'Система / гость' },
          { key: 'action', label: 'Действие', render: r => <span className="mono">{r.action}</span> },
          { key: 'entity', label: 'Объект', render: r => r.entity + (r.entity_id ? ' #' + r.entity_id : '') },
          { key: 'details', label: 'Детали', render: r => (Object.keys(r.details).length ? JSON.stringify(r.details) : '—') },
        ]} />
      ) : <Empty>За выбранный период действий не было.</Empty>}
      <Pager page={1} pages={2} />
    </>
  )
}
