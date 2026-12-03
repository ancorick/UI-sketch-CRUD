// =====================================================================
//  Живые экраны админки. Все маршруты /api/users, /api/admin, /api/settings — только для админа
//  (сервер ответит 401/403 любому другому).
// =====================================================================
import { useCallback, useEffect, useState } from 'react'
import { go } from '../nav'
import { api } from '../api'
import { useAuth } from '../auth'
import { fmtDate, fmtDateTime, fullName, LABELS } from '../mock'
import {
  Avatar, Badge, Button, Empty, KeyValue, LinkButton, Modal, Note, PasswordInput, Row, SearchInput, Section,
  Select, Spinner, StatusBadge, Switch, Tabs, TextArea, TextInput, Tiles,
} from '../ui'
import { RequestedRole, RoleDecision } from '../domain/Rows'
import { DoneToast, errorResult, LoadGate, NeedLogin, RoleGate, ServerResponse, useAction, useApi } from './kit'
import { StaffFeedback } from './staff'

const ROLE_OPTIONS = Object.entries(LABELS.role)

// ===================== Обзор: GET /api/admin/overview + журнал =====================
export function LiveOverview() {
  return <RoleGate who="admin" title="Обзор"><Overview /></RoleGate>
}
function Overview() {
  const state = useApi('/admin/overview')
  const log = useApi('/admin/audit-log?limit=5')
  return (
    <LoadGate title="Обзор" state={state}>{o => {
      const todo = [
        [o.pending_users, 'Аккаунтов ждут подтверждения', 'a-moderation'],
        [o.pending_events, 'Ивентов на модерации', 'a-moderation'],
        [o.pending_posts, 'Постов на модерации', 'a-moderation'],
        [o.events_without_about, 'Опубликовано без описания', 'a-events'],
        [o.blocked_users, 'Заблокированных аккаунтов', 'a-users'],
      ].filter(([n]) => n > 0)
      return (
        <>
          <h1 className="page">Обзор</h1>
          <p className="lead">Всё, чем управляет Event Hub, в одном месте.</p>
          <Tiles items={[[o.users, 'аккаунтов'], [o.events, 'ивентов'], [o.registrations, 'билетов'], [o.posts, 'постов'], [o.feedback, 'отзывов'], [o.guests_without_account, 'гостей без аккаунта']]} wide />
          <Section>Что требует внимания</Section>
          {!todo.length ? <Empty icon="✓" title="Всё разобрано">Нет заявок и постов на модерации.</Empty>
            : todo.map(([n, label, to]) => <Row key={label} title={`${label}: ${n}`} side={<Button size="sm" variant="ghost" onClick={() => go(to)}>Открыть</Button>} />)}
          <Section>Последние действия</Section>
          {(log.data || []).map(a => <AuditLine key={a.id} a={a} />)}
          <Button variant="ghost" onClick={() => go('a-audit')}>Весь журнал</Button>
        </>
      )
    }}</LoadGate>
  )
}

const AuditLine = ({ a }) => (
  <Row title={<><span className="mono">{a.action}</span> · {a.entity}{a.entity_id ? ' #' + a.entity_id : ''}</>}
    meta={<>{a.actor_name || 'Система / гость'}{a.actor_email && ' · ' + a.actor_email} · {fmtDateTime(a.created_at)}
      {Object.keys(a.details || {}).length > 0 && <><br /><span className="mono">{JSON.stringify(a.details)}</span></>}</>} />
)

// ===================== Журнал действий: GET /api/admin/audit-log =====================
export function LiveAudit() {
  return <RoleGate who="admin" title="Журнал действий"><Audit /></RoleGate>
}
function Audit() {
  const [limit, setLimit] = useState('50')
  const state = useApi('/admin/audit-log?limit=' + limit)
  return (
    <>
      <h1 className="page">Журнал действий</h1>
      <p className="lead">Кто, что и когда сделал. Журнал только читается: историю менять нельзя.</p>
      <Select label="Сколько показать" name="limit" value={limit} onChange={setLimit} options={[['20', '20'], ['50', '50'], ['200', '200']]} />
      <LoadGate state={state}>{rows => (rows.length ? rows.map(a => <AuditLine key={a.id} a={a} />) : <Empty icon="☰" title="Пусто" />)}</LoadGate>
    </>
  )
}

// ===================== Модерация: GET /api/admin/moderation + approve / reject =====================
export function LiveModeration() {
  const auth = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('users')
  const { run, result, busy } = useAction()
  const [rejecting, setRejecting] = useState(null)   // { kind, item }
  const [reason, setReason] = useState('')

  const load = useCallback(() => {
    setError(null)
    api('GET', '/admin/moderation').then(r => setData(r.data)).catch(err => setError(err))
  }, [])
  useEffect(() => { load() }, [load, auth.user])

  // kind: users | posts | events → путь API
  const act = async (kind, item, action, body) => {
    const name = kind === 'users' ? fullName(item) : item.title || item.author_name
    const res = await run('POST', `/${kind}/${item.id}/${action}`, body, r =>
      `${action === 'approve' ? 'Подтверждено' : 'Отклонено'}: ${name}${kind === 'users' && action === 'approve' ? ` → роль «${LABELS.role[r.data.role]}»` : ''}`, kind + item.id)
    if (res) load()
  }

  if (error) {
    if (error.status === 401 || error.status === 403) return <NeedLogin title="Модерация" who="admin" error={error} />
    return <><h1 className="page">Модерация</h1><ServerResponse result={errorResult(error)} /></>
  }
  if (!data) return <><h1 className="page">Модерация</h1><Spinner /></>

  const lists = {
    users: data.users.map(u => (
      <Row key={u.id} avatar={<Avatar user={u} />} title={<>{fullName(u)} <RequestedRole user={u} /></>}
        meta={<>{u.email} · сейчас: {LABELS.role[u.role]} · заявка {fmtDateTime(u.created_at)}</>}>
        <RoleDecision user={u} busy={busy === 'users' + u.id}
          onApprove={role => act('users', u, 'approve', role ? { role } : {})}
          onReject={() => { setRejecting({ kind: 'users', item: u }); setReason('') }} />
      </Row>
    )),
    posts: data.posts.map(p => (
      <Row key={p.id} title={`${LABELS.post_type[p.type]} · ${p.author_name}`} meta={p.text}
        side={<><Button size="sm" loading={busy === 'posts' + p.id} onClick={() => act('posts', p, 'approve')}>Одобрить</Button>
          <Button size="sm" variant="ghost" onClick={() => { setRejecting({ kind: 'posts', item: p }); setReason('') }}>Отклонить</Button></>} />
    )),
    events: data.events.map(e => (
      <Row key={e.id} title={<button type="button" className="linklike" onClick={() => go('event', e.id)}>{e.title}</button>}
        meta={<>{LABELS.event_kind[e.kind]} · {fmtDate(e.event_date, e.event_time)} · {e.place} · автор: {e.author_name} ({LABELS.role[e.author_role]})</>}
        side={<><Button size="sm" loading={busy === 'events' + e.id} onClick={() => act('events', e, 'approve')}>Одобрить</Button>
          <Button size="sm" variant="ghost" onClick={() => { setRejecting({ kind: 'events', item: e }); setReason('') }}>Вернуть</Button></>} />
    )),
  }

  return (
    <>
      <h1 className="page">Модерация</h1>
      <p className="lead">Всё, что ждёт решения: новые аккаунты, посты и ивенты преподавателей и организаторов.</p>
      <Tabs value={tab} onChange={setTab} items={[['users', 'Аккаунты', data.users.length], ['posts', 'Посты', data.posts.length], ['events', 'Ивенты', data.events.length]]} />
      <ServerResponse result={result} />
      {lists[tab]}
      {!lists[tab].length && <Empty icon="✓" title="Очередь пуста">Новые заявки появятся здесь.</Empty>}
      <Button variant="ghost" onClick={load}>Обновить</Button>
      {rejecting && (
        <Modal title="Отклонить" onClose={() => setRejecting(null)}>
          <TextArea label="Причина (её увидит автор)" name="reason" value={reason} onChange={setReason} />
          <Button onClick={() => { const r = rejecting; setRejecting(null); act(r.kind, r.item, 'reject', { reason }) }}>Отклонить</Button>
          <LinkButton onClick={() => setRejecting(null)}>Отмена</LinkButton>
        </Modal>
      )}
      <DoneToast result={result} />
    </>
  )
}

// ===================== Люди: GET /api/users + роль / блок / удаление =====================
export function LiveUsers() {
  const auth = useAuth()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 250); return () => clearTimeout(t) }, [q])
  const params = new URLSearchParams()
  if (debounced) params.set('q', debounced)
  if (role) params.set('role', role)
  if (status) params.set('status', status)
  const state = useApi('/users' + (params.size ? '?' + params : ''))
  const { run, result, busy } = useAction()
  const act = async (u, label, method, path, body) => { if (await run(method, path, body, `${label}: ${fullName(u)} (${u.email})`, 'u' + u.id)) state.reload() }
  const me = auth.user?.id

  return (
    <LoadGate title="Люди" who="admin" state={state}>{users => (
      <>
        <h1 className="page">Люди</h1>
        <p className="lead">Аккаунты, роли и доступ.</p>
        <Button onClick={() => go('a-user-new')}>+ Добавить пользователя</Button>
        <SearchInput placeholder="Поиск по имени или почте" value={q} onChange={setQ} />
        <div className="filters">
          <Select label="Роль" name="role" placeholder="Все роли" value={role} onChange={setRole} options={ROLE_OPTIONS} />
          <Select label="Статус" name="status" placeholder="Все, кроме удалённых" value={status} onChange={setStatus} options={Object.entries(LABELS.user_status)} />
        </div>
        <div style={{ height: 12 }} />
        <ServerResponse result={result} />
        {users.map(u => {
          const isMe = u.id === me
          const b = busy === 'u' + u.id
          return (
            <Row key={u.id} avatar={<Avatar user={u} />}
              title={<><button type="button" className="linklike" onClick={() => go('a-user', u.id)}>{fullName(u)}</button> {isMe && <span className="meta">(это вы)</span>}</>}
              meta={<>#{u.id} · {u.email} · создан {fmtDateTime(u.created_at)}{u.status_reason && <> · {u.status_reason}</>}</>}
              side={<>
                <StatusBadge kind="user_status" value={u.status} />
                {u.status !== 'pending' && (
                  <select className="sel role-inline" aria-label={`Роль ${u.email}`} value={u.role} disabled={isMe || b}
                    onChange={e => act(u, `Роль → «${LABELS.role[e.target.value]}»`, 'PATCH', `/users/${u.id}`, { role: e.target.value })}>
                    {ROLE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                )}
                {u.status === 'active' && <Button size="sm" variant="ghost" disabled={isMe || b} onClick={() => act(u, 'Заблокирован', 'POST', `/users/${u.id}/block`, {})}>Блок</Button>}
                {['blocked', 'rejected'].includes(u.status) && <Button size="sm" variant="ghost" disabled={b} onClick={() => act(u, 'Разблокирован', 'POST', `/users/${u.id}/unblock`)}>Разблокировать</Button>}
                <Button size="sm" variant="danger" disabled={isMe || u.role === 'admin' || b}
                  title={isMe ? 'Себя удалить нельзя' : u.role === 'admin' ? 'Админа удалить нельзя — сначала смените ему роль' : 'Удалить навсегда'}
                  onClick={() => setConfirmDelete(u)}>Удалить</Button>
              </>}>
              {u.status === 'pending' && (
                <RoleDecision user={u} busy={b}
                  onApprove={r => act(u, 'Подтверждён', 'POST', `/users/${u.id}/approve`, r ? { role: r } : {})}
                  onReject={() => act(u, 'Отклонён', 'POST', `/users/${u.id}/reject`, {})} />
              )}
            </Row>
          )
        })}
        {!users.length && <Empty>Никого не нашли.</Empty>}
        {confirmDelete && (
          <Modal center title="Удалить пользователя?">
            <p className="meta" style={{ marginBottom: 14 }}>
              {fullName(confirmDelete)} · {confirmDelete.email}. Строка удалится из базы навсегда, билеты останутся без привязки к аккаунту.
            </p>
            <Button variant="danger" onClick={() => { const u = confirmDelete; setConfirmDelete(null); act(u, 'Удалён', 'DELETE', `/users/${u.id}`) }}>Удалить навсегда</Button>
            <LinkButton onClick={() => setConfirmDelete(null)}>Отмена</LinkButton>
          </Modal>
        )}
        <DoneToast result={result} />
      </>
    )}</LoadGate>
  )
}

// ===================== Карточка пользователя: GET/PATCH /api/users/:id, пароль, удаление =====================
export function LiveUser({ param }) {
  return <RoleGate who="admin" title="Карточка пользователя">{param ? <UserCard id={param} /> : <Empty title="Пользователь не выбран" action={<Button onClick={() => go('a-users')}>К списку</Button>} />}</RoleGate>
}
function UserCard({ id }) {
  const auth = useAuth()
  const state = useApi(`/users/${id}`)
  const [form, setForm] = useState(null)
  const [tmpPass, setTmpPass] = useState('')
  const [confirm, setConfirm] = useState(false)
  const { run, result, busy, fields } = useAction()
  const u = state.data
  useEffect(() => { if (u) setForm({ first_name: u.first_name, last_name: u.last_name, phone: u.phone || '', role: u.role }) }, [u])
  const isMe = u?.id === auth.user.id
  const act = async (method, path, body, message, key) => { const r = await run(method, path, body, message, key); if (r) state.reload(); return r }
  return (
    <LoadGate title="Карточка пользователя" state={state}>{() => form && (
      <>
        <LinkButton onClick={() => go('a-users')}>← Люди</LinkButton>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', margin: '10px 0 14px' }}>
          <Avatar user={u} large />
          <div><h1 className="page" style={{ margin: 0 }}>{fullName(u)}</h1><div className="meta">{u.email}</div></div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <Badge dark>{LABELS.role[u.role]}</Badge><StatusBadge kind="user_status" value={u.status} />
          {u.email_verified_at ? <Badge tone="good">✓ Почта подтверждена</Badge> : <Badge dash>Почта не подтверждена</Badge>}
        </div>
        <KeyValue k="Билетов">{u.tickets_count}</KeyValue>
        <KeyValue k="Постов">{u.posts_count}</KeyValue>
        <KeyValue k="Создан">{fmtDateTime(u.created_at)}</KeyValue>
        <KeyValue k="Последний вход">{fmtDateTime(u.last_login_at)}</KeyValue>
        {u.status_reason && <KeyValue k="Причина">{u.status_reason}</KeyValue>}
        <ServerResponse result={result} />

        <Section>Данные</Section>
        <form onSubmit={e => { e.preventDefault(); act('PATCH', `/users/${id}`, isMe ? { first_name: form.first_name, last_name: form.last_name, phone: form.phone || null } : { ...form, phone: form.phone || null }, 'Сохранено', 'save') }} noValidate>
          <div className="cols2">
            <TextInput label="Имя" name="first_name" value={form.first_name} onChange={v => setForm(f => ({ ...f, first_name: v }))} error={fields.first_name} />
            <TextInput label="Фамилия" name="last_name" value={form.last_name} onChange={v => setForm(f => ({ ...f, last_name: v }))} error={fields.last_name} />
          </div>
          <TextInput label="Телефон" name="phone" value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} error={fields.phone} />
          <Select label="Роль" name="role" value={form.role} onChange={v => setForm(f => ({ ...f, role: v }))} options={ROLE_OPTIONS} disabled={isMe} help={isMe ? 'Себе роль сменить нельзя' : undefined} />
          <Button type="submit" loading={busy === 'save'}>Сохранить изменения</Button>
        </form>

        <Section>Доступ</Section>
        <div className="acts">
          {u.status === 'pending' && <Button size="sm" onClick={() => act('POST', `/users/${id}/approve`, {}, 'Подтверждён', 'a')}>Подтвердить</Button>}
          {u.status === 'active' && !isMe && <Button size="sm" variant="ghost" onClick={() => act('POST', `/users/${id}/block`, {}, 'Заблокирован', 'b')}>Заблокировать</Button>}
          {['blocked', 'rejected'].includes(u.status) && <Button size="sm" variant="ghost" onClick={() => act('POST', `/users/${id}/unblock`, undefined, 'Разблокирован', 'b')}>Разблокировать</Button>}
        </div>
        <form onSubmit={async e => { e.preventDefault(); if (await act('POST', `/users/${id}/password`, { password: tmpPass }, undefined, 'p')) setTmpPass('') }} noValidate>
          <PasswordInput label="Временный пароль" name="tmp_password" value={tmpPass} onChange={setTmpPass} error={fields.password} help="Человек войдёт с ним и сменит в профиле" />
          <Button type="submit" variant="ghost" loading={busy === 'p'}>Задать временный пароль</Button>
        </form>

        {!isMe && u.role !== 'admin' && <><Section>Опасная зона</Section><Button variant="danger" onClick={() => setConfirm(true)}>Удалить пользователя</Button></>}
        {confirm && (
          <Modal center title="Удалить пользователя?">
            <p className="meta" style={{ marginBottom: 14 }}>Строка удалится, билеты останутся без привязки к аккаунту</p>
            <Button variant="danger" onClick={async () => { setConfirm(false); if (await run('DELETE', `/users/${id}`, undefined, 'Удалён')) setTimeout(() => go('a-users'), 800) }}>Удалить навсегда</Button>
            <LinkButton onClick={() => setConfirm(false)}>Отмена</LinkButton>
          </Modal>
        )}
        <DoneToast result={result} />
      </>
    )}</LoadGate>
  )
}

// ===================== Новый пользователь: POST /api/users =====================
export function LiveUserNew() {
  return <RoleGate who="admin" title="Новый пользователь"><UserNew /></RoleGate>
}
function UserNew() {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '', role: 'guest' })
  const { run, result, busy, fields } = useAction()
  const set = k => v => setForm(f => ({ ...f, [k]: v }))
  const submit = async e => {
    e.preventDefault()
    const res = await run('POST', '/users', { ...form, phone: form.phone || null }, r => `Создан: ${fullName(r.data)} (${r.data.email})`)
    if (res) setTimeout(() => go('a-user', res.data.id), 900)
  }
  return (
    <>
      <LinkButton onClick={() => go('a-users')}>← Люди</LinkButton>
      <h1 className="page">Новый пользователь</h1>
      <p className="lead">Созданный админом аккаунт сразу активен (без модерации).</p>
      <form onSubmit={submit} noValidate>
        <div className="cols2">
          <TextInput label="Имя" name="first_name" required value={form.first_name} onChange={set('first_name')} error={fields.first_name} />
          <TextInput label="Фамилия" name="last_name" required value={form.last_name} onChange={set('last_name')} error={fields.last_name} />
        </div>
        <TextInput label="Почта" name="email" type="email" required value={form.email} onChange={set('email')} error={fields.email} />
        <TextInput label="Телефон" name="phone" value={form.phone} onChange={set('phone')} error={fields.phone} />
        <Select label="Роль" name="role" value={form.role} onChange={set('role')} options={ROLE_OPTIONS} error={fields.role} />
        <PasswordInput label="Временный пароль" required value={form.password} onChange={set('password')} error={fields.password} help="Человек сменит его в профиле" />
        <Button type="submit" loading={!!busy}>Создать пользователя</Button>
      </form>
      <ServerResponse result={result} />
    </>
  )
}

// ===================== Контент: посты (закрепить / скрыть / удалить) и отзывы =====================
export function LiveContent() {
  return <RoleGate who="admin" title="Контент"><Content /></RoleGate>
}
function Content() {
  const [tab, setTab] = useState('posts')
  return (
    <>
      <h1 className="page">Контент</h1>
      <p className="lead">Модерация ленты и отзывов.</p>
      <Tabs value={tab} onChange={setTab} items={[['posts', 'Посты'], ['feedback', 'Отзывы']]} />
      {tab === 'posts' ? <AdminPosts /> : <StaffFeedback canDelete />}
    </>
  )
}
function AdminPosts() {
  const state = useApi('/posts/manage')
  const { run, result, busy } = useAction()
  const act = async (p, action, message, method = 'POST') => {
    if (await run(method, `/posts/${p.id}${action ? '/' + action : ''}`, method === 'POST' ? {} : undefined, message, action + p.id)) state.reload()
  }
  return (
    <>
      <ServerResponse result={result} />
      <LoadGate state={state}>{posts => (!posts.length ? <Empty icon="≡" title="Постов нет" /> : posts.map(p => (
        <Row key={p.id} title={<>{LABELS.post_type[p.type]} · {p.author_name} {p.pinned && <Badge>Закреплено</Badge>}</>}
          meta={<>{p.text.slice(0, 160)}{p.text.length > 160 && '…'} · ♥ {p.likes}</>}
          side={<>
            <StatusBadge kind="post_status" value={p.status} />
            {p.status === 'pending' && <Button size="sm" loading={busy === 'approve' + p.id} onClick={() => act(p, 'approve', 'Опубликовано')}>Одобрить</Button>}
            {p.status === 'published' && <Button size="sm" variant="ghost" loading={busy === (p.pinned ? 'unpin' : 'pin') + p.id} onClick={() => act(p, p.pinned ? 'unpin' : 'pin', p.pinned ? 'Откреплено' : 'Закреплено')}>{p.pinned ? 'Открепить' : 'Закрепить'}</Button>}
            {p.status === 'published' && <Button size="sm" variant="ghost" loading={busy === 'hide' + p.id} onClick={() => act(p, 'hide', 'Скрыт из ленты')}>Скрыть</Button>}
            {p.status === 'hidden' && <Button size="sm" variant="ghost" loading={busy === 'unhide' + p.id} onClick={() => act(p, 'unhide', 'Возвращён в ленту')}>Вернуть</Button>}
            <Button size="sm" variant="danger" loading={busy === '' + p.id} onClick={() => act(p, '', 'Пост удалён', 'DELETE')}>Удалить</Button>
          </>} />
      )))}</LoadGate>
      <DoneToast result={result} />
    </>
  )
}

// ===================== Настройки: GET/PATCH /api/settings =====================
export function LiveSettings() {
  return <RoleGate who="admin" title="Настройки"><Settings /></RoleGate>
}
function Settings() {
  const state = useApi('/settings')
  const [form, setForm] = useState(null)
  const { run, result, busy, fields } = useAction()
  const s = state.data
  useEffect(() => { if (s) setForm({ ...s, student_domains: s.student_domains.join(', ') }) }, [s])
  const set = k => v => setForm(f => ({ ...f, [k]: v }))
  const submit = async e => {
    e.preventDefault()
    const body = {
      brand: form.brand, default_capacity: Number(form.default_capacity),
      student_domains: form.student_domains.split(',').map(d => d.trim()).filter(Boolean),
      guest_registration_enabled: form.guest_registration_enabled, require_account_approval: form.require_account_approval,
      require_post_approval: form.require_post_approval, require_event_approval: form.require_event_approval,
    }
    if (await run('PATCH', '/settings', body, 'Настройки сохранены')) state.reload()
  }
  return (
    <LoadGate title="Настройки" state={state}>{() => form && (
      <>
        <h1 className="page">Настройки</h1>
        <p className="lead">Правила сайта. Изменения сразу видны гостям.</p>
        <form onSubmit={submit} noValidate>
          <TextInput label="Название в шапке" name="brand" value={form.brand} onChange={set('brand')} error={fields.brand} />
          <TextInput label="Студенческие домены почты (через запятую)" name="student_domains" value={form.student_domains} onChange={set('student_domains')} error={fields.student_domains}
            help="Почта на таком домене = роль «Студент», видит вкладку «Для студентов»" />
          <TextInput label="Вместимость нового ивента по умолчанию" name="default_capacity" type="number" min="1" value={form.default_capacity} onChange={set('default_capacity')} error={fields.default_capacity} />
          <Switch label="Гость может записаться без аккаунта" hint="Только имя и почта" checked={form.guest_registration_enabled} onChange={set('guest_registration_enabled')} />
          <Switch label="Подтверждать новые аккаунты" hint="Иначе обычные аккаунты сразу активны (преподаватель и организатор — всегда через админа)" checked={form.require_account_approval} onChange={set('require_account_approval')} />
          <Switch label="Модерировать посты организаторов" checked={form.require_post_approval} onChange={set('require_post_approval')} />
          <Switch label="Модерировать ивенты организаторов" hint="Ивенты преподавателей — всегда через проверку" checked={form.require_event_approval} onChange={set('require_event_approval')} />
          <Button type="submit" loading={!!busy}>Сохранить</Button>
        </form>
        <ServerResponse result={result} />
        <DoneToast result={result} />
      </>
    )}</LoadGate>
  )
}
