// =====================================================================
//  «Живые» экраны: работают с настоящим API (только в веб-версии).
//  Регистрация, вход, профиль, модерация. Под каждым действием видно, что ответил сервер:
//  код статуса (201 Created, 409 Conflict…) и сообщение.
// =====================================================================
import { useCallback, useEffect, useState } from 'react'
import { go } from '../nav'
import { api, ApiError, statusLine } from '../api'
import { ROLE_HOME, useAuth } from '../auth'
import { fmtDateTime, fullName, LABELS } from '../mock'
import { Avatar, Badge, Button, Empty, FormErrors, KeyValue, LinkButton, Modal, Note, PasswordInput, Row, SearchInput, Section, Select, Spinner, StatusBadge, Tabs, TextArea, TextInput, Toast } from '../ui'
import { RolePicker } from '../domain/Forms'
import { RequestedRole, RoleDecision } from '../domain/Rows'

// Ответ сервера: «201 Created» + сообщение. ok — успех (зелёный в дизайне), иначе — ошибка.
export function ServerResponse({ result }) {
  if (!result) return null
  const ok = result.status >= 200 && result.status < 300
  return (
    <div className={'server-response ' + (ok ? 'ok' : 'bad')} role="status">
      <div className="server-response__status mono">Ответ сервера: <b>{statusLine(result.status)}</b></div>
      {result.message && <div>{result.message}</div>}
      {result.body && <pre className="mono">{JSON.stringify(result.body, null, 2)}</pre>}
    </div>
  )
}

const errorResult = err => ({ status: err.status, message: err.message })

// ---------- Регистрация: POST /api/auth/register ----------
export function LiveSignup() {
  const auth = useAuth()
  const empty = { first_name: '', last_name: '', email: '', phone: '', password: '', requested_role: 'guest' }
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = key => value => setForm(f => ({ ...f, [key]: value }))

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setErrors({}); setResult(null)
    try {
      const res = await auth.register(form)
      const u = res.data.user
      setResult({
        status: res.status,
        message: res.data.message,
        body: { id: u.id, email: u.email, role: u.role, requested_role: u.requested_role, status: u.status, token: res.data.token ? '…получен' : null },
      })
      setForm(empty)
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
      setErrors(err.fields)
      setResult(errorResult(err))
    } finally { setBusy(false) }
  }

  return (
    <>
      <h1 className="page">Создать аккаунт</h1>
      <p className="lead">Данные уходят на сервер и сохраняются в базе PostgreSQL.</p>
      {Object.keys(errors).length > 0 && <FormErrors items={Object.entries(errors).map(([k, v]) => `${k}: ${v}`)} />}
      <form onSubmit={submit} noValidate>
        <div className="cols2">
          <TextInput label="Имя" name="first_name" required value={form.first_name} onChange={set('first_name')} error={errors.first_name} />
          <TextInput label="Фамилия" name="last_name" required value={form.last_name} onChange={set('last_name')} error={errors.last_name} />
        </div>
        <TextInput label="Почта" name="email" type="email" required value={form.email} onChange={set('email')} error={errors.email}
          help="Почта на student.am — студента подтвердим автоматически" />
        <TextInput label="Телефон (необязательно)" name="phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <PasswordInput required value={form.password} onChange={set('password')} error={errors.password} help="Минимум 6 символов" />
        <RolePicker value={form.requested_role} onChange={set('requested_role')} error={errors.requested_role} />
        <Button type="submit" loading={busy}>Создать аккаунт</Button>
        <LinkButton onClick={() => go('login')}>Уже есть аккаунт? Войти</LinkButton>
      </form>
      <ServerResponse result={result} />
      {result?.status === 201 && result.body?.status === 'pending' && (
        <Note>Заявка ждёт решения админа. Войдите как <b>admin@picsart.academy</b> / 123456 → «Модерация» — там она появится.</Note>
      )}
    </>
  )
}

// ---------- Вход: POST /api/auth/login ----------

// ВРЕМЕННО, для разработки: кнопки, которые сами подставляют почту и пароль тестовых аккаунтов (из db/seed.js).
// Перед выпуском поставить false — и блок исчезнет.
const SHOW_DEMO_LOGINS = true
const DEMO_LOGINS = [
  ['admin@picsart.academy', 'Админ'],
  ['staff@picsart.academy', 'Организатор'],
  ['teacher@picsart.academy', 'Преподаватель'],
  ['anna@student.am', 'Студент'],
]
const DEMO_PASSWORD = '123456'

export function LiveLogin() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setResult(null)
    try {
      const res = await auth.login(email, password)
      setResult({ status: res.status, message: `Вы вошли как ${fullName(res.data.user)} (${LABELS.role[res.data.user.role]})` })
      setTimeout(() => go(ROLE_HOME[res.data.user.role] || 'home'), 600)
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
      setResult(errorResult(err))
    } finally { setBusy(false) }
  }

  return (
    <>
      <h1 className="page">Вход</h1>
      <p className="lead">Настоящий вход: сервер проверяет пароль и выдаёт токен.</p>
      {SHOW_DEMO_LOGINS && (
        <div className="demo-logins">
          <div className="sec" style={{ marginTop: 0 }}>Быстрый вход · временно, для разработки</div>
          <Button variant="ghost" onClick={() => { setEmail(DEMO_LOGINS[0][0]); setPassword(DEMO_PASSWORD); setResult(null) }}>
            ⚡ Подставить данные админа
          </Button>
          <div className="acts">
            {DEMO_LOGINS.slice(1).map(([mail, label]) => (
              <Button key={mail} size="sm" variant="ghost" onClick={() => { setEmail(mail); setPassword(DEMO_PASSWORD); setResult(null) }}>{label}</Button>
            ))}
          </div>
          <p className="hint" style={{ margin: '8px 0 0' }}>Кнопка заполняет почту и пароль — потом нажмите «Войти».</p>
        </div>
      )}
      <form onSubmit={submit} noValidate>
        <TextInput label="Почта" name="email" type="email" required value={email} onChange={setEmail} autoComplete="email" />
        <PasswordInput required value={password} onChange={setPassword} />
        <Button type="submit" loading={busy}>Войти</Button>
        <LinkButton onClick={() => go('signup')}>Нет аккаунта? Зарегистрироваться</LinkButton>
      </form>
      <ServerResponse result={result} />
      <p className="hint" style={{ marginTop: 12 }}>Тестовые входы (пароль 123456): admin@picsart.academy, staff@picsart.academy, teacher@picsart.academy, anna@student.am</p>
    </>
  )
}

// ---------- Профиль: GET /api/me ----------
export function LiveProfile() {
  const auth = useAuth()
  const u = auth.user
  if (!u) {
    return (
      <>
        <h1 className="page">Профиль</h1>
        <Empty icon="○" title="Вы не вошли">Войдите или создайте аккаунт — данные сохранятся в базе.</Empty>
        <Button onClick={() => go('login')}>Войти</Button>
        <Button variant="ghost" onClick={() => go('signup')}>Создать аккаунт</Button>
      </>
    )
  }
  return (
    <>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
        <Avatar user={u} large />
        <div><h1 className="page" style={{ margin: 0 }}>{fullName(u)}</h1><div className="meta">{u.email}</div></div>
      </div>
      <div style={{ marginBottom: 14 }}><Badge dark>{LABELS.role[u.role]}</Badge><StatusBadge kind="user_status" value={u.status} /></div>
      <Section>Данные из базы (GET /api/me)</Section>
      <KeyValue k="id">{u.id}</KeyValue>
      <KeyValue k="Телефон">{u.phone || '—'}</KeyValue>
      <KeyValue k="Создан">{fmtDateTime(u.created_at)}</KeyValue>
      <KeyValue k="Последний вход">{fmtDateTime(u.last_login_at)}</KeyValue>
      {u.role === 'admin' && <Button onClick={() => go('a-moderation')}>Открыть модерацию</Button>}
      <Button variant="ghost" onClick={() => { auth.logout(); go('home') }}>Выйти</Button>
    </>
  )
}

// ---------- Люди (админ): GET /api/users + роль / блок / удаление ----------
//   GET    /api/users?q=&role=&status=   — список (удалённых по умолчанию не показывает)
//   PATCH  /api/users/:id { role }        — сменить роль
//   POST   /api/users/:id/block|unblock   — заблокировать / вернуть
//   DELETE /api/users/:id                 — удалить навсегда (204 No Content); себя и админов удалить нельзя
export function LiveUsers() {
  const auth = useAuth()
  const [users, setUsers] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [result, setResult] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (role) params.set('role', role)
    if (status) params.set('status', status)
    const qs = params.toString()
    api('GET', '/users' + (qs ? '?' + qs : ''))
      .then(r => { setUsers(r.data); setError(null) })
      .catch(err => setError(err))
  }, [q, role, status])
  // небольшая задержка, чтобы не слать запрос на каждую букву поиска
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load, auth.user])

  const act = async (u, label, method, path, body) => {
    setBusyId(u.id); setResult(null)
    try {
      const res = await api(method, path, body)
      setResult({ status: res.status, message: `${label}: ${fullName(u)} (${u.email})` })
      load()
    } catch (err) {
      setResult(errorResult(err))
    } finally { setBusyId(null) }
  }

  if (error) {
    const needLogin = error.status === 401 || error.status === 403
    return (
      <>
        <h1 className="page">Люди</h1>
        <ServerResponse result={errorResult(error)} />
        {needLogin && <Note>Список пользователей доступен только админу. Войдите как <b>admin@picsart.academy</b> / 123456.</Note>}
        {needLogin && <Button onClick={() => go('login')}>Войти</Button>}
      </>
    )
  }

  const me = auth.user?.id
  return (
    <>
      <h1 className="page">Люди</h1>
      <p className="lead">Живые данные из базы: все аккаунты, роли и доступ.</p>
      <SearchInput placeholder="Поиск по имени или почте" value={q} onChange={setQ} />
      <div className="filters">
        <Select label="Роль" name="role" placeholder="Все роли" value={role} onChange={setRole} options={Object.entries(LABELS.role)} />
        <Select label="Статус" name="status" placeholder="Все, кроме удалённых" value={status} onChange={setStatus} options={Object.entries(LABELS.user_status)} />
      </div>
      <div style={{ height: 12 }} />
      <ServerResponse result={result} />
      {!users ? <Spinner /> : users.map(u => {
        const isMe = u.id === me
        const busy = busyId === u.id
        return (
          <Row key={u.id} avatar={<Avatar user={u} />}
            title={<>{fullName(u)} {isMe && <span className="meta">(это вы)</span>}</>}
            meta={<>#{u.id} · {u.email} · создан {fmtDateTime(u.created_at)}{u.status_reason && <> · {u.status_reason}</>}</>}
            side={<>
              <StatusBadge kind="user_status" value={u.status} />
              {u.status !== 'pending' && (
                <select className="sel role-inline" aria-label={`Роль ${u.email}`} value={u.role} disabled={isMe || busy}
                  onChange={e => act(u, `Роль → «${LABELS.role[e.target.value]}»`, 'PATCH', `/users/${u.id}`, { role: e.target.value })}>
                  {Object.entries(LABELS.role).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              )}
              {u.status === 'active' && <Button size="sm" variant="ghost" disabled={isMe || busy} onClick={() => act(u, 'Заблокирован', 'POST', `/users/${u.id}/block`, {})}>Блок</Button>}
              {['blocked', 'rejected'].includes(u.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(u, 'Разблокирован', 'POST', `/users/${u.id}/unblock`)}>Разблокировать</Button>}
              <Button size="sm" variant="danger" disabled={isMe || u.role === 'admin' || busy}
                title={isMe ? 'Себя удалить нельзя' : u.role === 'admin' ? 'Админа удалить нельзя — сначала смените ему роль' : 'Удалить навсегда'}
                onClick={() => setConfirmDelete(u)}>Удалить</Button>
            </>}>
            {u.status === 'pending' && (
              <RoleDecision user={u} busy={busy}
                onApprove={r => act(u, 'Подтверждён', 'POST', `/users/${u.id}/approve`, r ? { role: r } : {})}
                onReject={() => act(u, 'Отклонён', 'POST', `/users/${u.id}/reject`, {})} />
            )}
          </Row>
        )
      })}
      {users && !users.length && <Empty>Никого не нашли.</Empty>}
      {confirmDelete && (
        <Modal center title="Удалить пользователя?">
          <p className="meta" style={{ marginBottom: 14 }}>
            {fullName(confirmDelete)} · {confirmDelete.email}. Строка удалится из базы навсегда, билеты останутся без привязки к аккаунту.
          </p>
          <Button variant="danger" onClick={() => { const u = confirmDelete; setConfirmDelete(null); act(u, 'Удалён', 'DELETE', `/users/${u.id}`) }}>Удалить навсегда</Button>
          <LinkButton onClick={() => setConfirmDelete(null)}>Отмена</LinkButton>
        </Modal>
      )}
    </>
  )
}

// ---------- Модерация: GET /api/admin/moderation + approve / reject ----------
export function LiveModeration() {
  const auth = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('users')
  const [busyId, setBusyId] = useState(null)
  const [result, setResult] = useState(null)
  const [rejecting, setRejecting] = useState(null)   // { kind, item }
  const [reason, setReason] = useState('')

  const load = useCallback(() => {
    setError(null)
    api('GET', '/admin/moderation').then(r => setData(r.data)).catch(err => setError(err))
  }, [])
  useEffect(() => { load() }, [load, auth.user])

  // kind: users | posts | events → путь API
  const act = async (kind, item, action, body) => {
    setBusyId(kind + item.id); setResult(null)
    try {
      const res = await api('POST', `/${kind}/${item.id}/${action}`, body)
      const name = kind === 'users' ? fullName(item) : item.title || item.author_name
      const extra = kind === 'users' && action === 'approve' ? ` → роль «${LABELS.role[res.data.role]}»` : ''
      setResult({ status: res.status, message: `${action === 'approve' ? 'Подтверждено' : 'Отклонено'}: ${name}${extra}` })
      load()
    } catch (err) {
      setResult(errorResult(err))
    } finally { setBusyId(null) }
  }

  if (error) {
    const needLogin = error.status === 401 || error.status === 403
    return (
      <>
        <h1 className="page">Модерация</h1>
        <ServerResponse result={errorResult(error)} />
        {needLogin && <Note>Модерация доступна только админу. Войдите как <b>admin@picsart.academy</b> / 123456.</Note>}
        {needLogin && <Button onClick={() => go('login')}>Войти</Button>}
      </>
    )
  }
  if (!data) return <><h1 className="page">Модерация</h1><Spinner /></>

  const lists = {
    users: data.users.map(u => (
      <Row key={u.id} avatar={<Avatar user={u} />} title={<>{fullName(u)} <RequestedRole user={u} /></>}
        meta={<>{u.email} · сейчас: {LABELS.role[u.role]} · заявка {fmtDateTime(u.created_at)}</>}>
        <RoleDecision user={u} busy={busyId === 'users' + u.id}
          onApprove={role => act('users', u, 'approve', role ? { role } : {})}
          onReject={() => { setRejecting({ kind: 'users', item: u }); setReason('') }} />
      </Row>
    )),
    posts: data.posts.map(p => (
      <Row key={p.id} title={`${LABELS.post_type[p.type]} · ${p.author_name}`} meta={p.text}
        side={<><Button size="sm" loading={busyId === 'posts' + p.id} onClick={() => act('posts', p, 'approve')}>Одобрить</Button>
          <Button size="sm" variant="ghost" onClick={() => { setRejecting({ kind: 'posts', item: p }); setReason('') }}>Отклонить</Button></>} />
    )),
    events: data.events.map(e => (
      <Row key={e.id} title={e.title}
        meta={<>{LABELS.event_kind[e.kind]} · {e.event_date} · {e.place} · автор: {e.author_name} ({LABELS.role[e.author_role]})</>}
        side={<><Button size="sm" loading={busyId === 'events' + e.id} onClick={() => act('events', e, 'approve')}>Одобрить</Button>
          <Button size="sm" variant="ghost" onClick={() => { setRejecting({ kind: 'events', item: e }); setReason('') }}>Вернуть</Button></>} />
    )),
  }

  return (
    <>
      <h1 className="page">Модерация</h1>
      <p className="lead">Живые данные из базы: всё, что ждёт решения админа.</p>
      <Tabs value={tab} onChange={setTab} items={[['users', 'Аккаунты', data.users.length], ['posts', 'Посты', data.posts.length], ['events', 'Ивенты', data.events.length]]} />
      <ServerResponse result={result} />
      {lists[tab]}
      {!lists[tab].length && <Empty icon="✓" title="Очередь пуста">Зарегистрируйте новый аккаунт с ролью «Преподаватель» — он появится здесь.</Empty>}
      <Button variant="ghost" onClick={load}>Обновить</Button>
      {rejecting && (
        <Modal title="Отклонить" onClose={() => setRejecting(null)}>
          <TextArea label="Причина (её увидит автор)" name="reason" value={reason} onChange={setReason} />
          <Button onClick={() => { const r = rejecting; setRejecting(null); act(r.kind, r.item, 'reject', { reason }) }}>Отклонить</Button>
          <LinkButton onClick={() => setRejecting(null)}>Отмена</LinkButton>
        </Modal>
      )}
      {result && result.status < 300 && <Toast>{statusLine(result.status)}</Toast>}
    </>
  )
}
