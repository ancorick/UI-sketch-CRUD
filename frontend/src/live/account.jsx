// =====================================================================
//  Живые экраны аккаунта: регистрация, вход, профиль, правка, удаление,
//  «Забыли пароль» → письмо → новый пароль, подтверждение почты.
//  Письма не отправляются по-настоящему: они приходят в «Почту (демо)» (#/mail).
// =====================================================================
import { useEffect, useRef, useState } from 'react'
import { go } from '../nav'
import { ApiError } from '../api'
import { ROLE_HOME, useAuth } from '../auth'
import { fmtDateTime, fullName, LABELS } from '../mock'
import { Avatar, Badge, Button, Empty, FormErrors, KeyValue, LinkButton, Note, PasswordInput, Section, Spinner, StatusBadge, TextInput } from '../ui'
import { RolePicker } from '../domain/Forms'
import { errorResult, ServerResponse, useAction } from './kit'

// Кнопка-ссылка в демо-почту конкретного адреса
export const MailLink = ({ email, children = '✉ Открыть письмо в «Почте (демо)»' }) => (
  <Button variant="ghost" onClick={() => go('mail', encodeURIComponent(email))}>{children}</Button>
)

// ---------- Регистрация: POST /api/auth/register ----------
export function LiveSignup() {
  const auth = useAuth()
  const empty = { first_name: '', last_name: '', email: '', phone: '', password: '', requested_role: 'guest' }
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = key => value => setForm(f => ({ ...f, [key]: value }))

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setErrors({}); setResult(null); setCreated(null)
    try {
      const res = await auth.register(form)
      const u = res.data.user
      setCreated(u)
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
      {created && (
        <>
          <Note>{`На ${created.email} ушло письмо «Подтвердите почту».`}{created.status === 'pending' && <> Заявка ждёт решения админа: войдите как <b>admin@picsart.academy</b> / 123456 → «Модерация».</>}</Note>
          <MailLink email={created.email} />
        </>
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
        <LinkButton onClick={() => go('forgot')}>Забыли пароль?</LinkButton>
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
  const { run, result, busy } = useAction()
  const u = auth.user
  if (!auth.ready) return <Spinner />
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
  const panel = { admin: ['a-overview', 'Открыть админку'], staff: ['s-events', 'Открыть панель организатора'], teacher: ['t-events', 'Мои ивенты и занятия'] }[u.role]
  return (
    <>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
        <Avatar user={u} large />
        <div><h1 className="page" style={{ margin: 0 }}>{fullName(u)}</h1><div className="meta">{u.email}</div></div>
      </div>
      <div style={{ marginBottom: 14 }}>
        <Badge dark>{LABELS.role[u.role]}</Badge><StatusBadge kind="user_status" value={u.status} />
        {u.email_verified_at ? <Badge tone="good">✓ Почта подтверждена</Badge> : <Badge dash>Почта не подтверждена</Badge>}
      </div>
      {!u.email_verified_at && (
        <Note>
          Подтвердите почту: письмо со ссылкой приходит в «Почту (демо)». Пока это ничего не ограничивает.
          <div className="acts" style={{ marginTop: 8 }}>
            <Button size="sm" loading={busy === 'verify'} onClick={() => run('POST', '/me/verify-email', {}, undefined, 'verify')}>Отправить письмо ещё раз</Button>
            <Button size="sm" variant="ghost" onClick={() => go('mail', encodeURIComponent(u.email))}>✉ Открыть почту</Button>
          </div>
        </Note>
      )}
      <ServerResponse result={result} />
      <Section>Данные из базы (GET /api/me)</Section>
      <KeyValue k="id">{u.id}</KeyValue>
      <KeyValue k="Телефон">{u.phone || '—'}</KeyValue>
      <KeyValue k="Создан">{fmtDateTime(u.created_at)}</KeyValue>
      <KeyValue k="Последний вход">{fmtDateTime(u.last_login_at)}</KeyValue>
      <div className="acts" style={{ marginTop: 14 }}>
        {panel && <Button onClick={() => go(panel[0])}>{panel[1]}</Button>}
        <Button variant="ghost" onClick={() => go('tickets')}>Мои билеты</Button>
        <Button variant="ghost" onClick={() => go('profile-edit')}>Редактировать профиль</Button>
        <Button variant="ghost" onClick={() => go('mail', encodeURIComponent(u.email))}>✉ Моя почта (демо)</Button>
      </div>
      <Button variant="ghost" onClick={() => { auth.logout(); go('home') }}>Выйти</Button>
      <LinkButton onClick={() => go('delete-account')}>Удалить аккаунт</LinkButton>
    </>
  )
}

// ---------- Правка профиля: PATCH /api/me, PATCH /api/me/password ----------
export function LiveProfileEdit() {
  const auth = useAuth()
  const u = auth.user
  const [form, setForm] = useState(null)
  const [pass, setPass] = useState({ current_password: '', new_password: '' })
  const profile = useAction()
  const password = useAction()
  useEffect(() => { if (u) setForm({ first_name: u.first_name, last_name: u.last_name, phone: u.phone || '' }) }, [u])
  if (!auth.ready) return <Spinner />
  if (!u) return <><h1 className="page">Редактировать профиль</h1><Button onClick={() => go('login')}>Войти</Button></>
  if (!form) return <Spinner />

  const saveProfile = async e => {
    e.preventDefault()
    const res = await profile.run('PATCH', '/me', form, 'Сохранено')
    if (res) await auth.refresh()
  }
  const savePassword = async e => {
    e.preventDefault()
    const res = await password.run('PATCH', '/me/password', pass)
    if (res) setPass({ current_password: '', new_password: '' })
  }
  return (
    <>
      <h1 className="page">Редактировать профиль</h1>
      <form onSubmit={saveProfile} noValidate>
        <div className="cols2">
          <TextInput label="Имя" name="first_name" required value={form.first_name} onChange={v => setForm(f => ({ ...f, first_name: v }))} error={profile.fields.first_name} />
          <TextInput label="Фамилия" name="last_name" required value={form.last_name} onChange={v => setForm(f => ({ ...f, last_name: v }))} error={profile.fields.last_name} />
        </div>
        <TextInput label="Телефон" name="phone" type="tel" value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} error={profile.fields.phone} />
        <TextInput label="Почта" name="email" value={u.email} disabled help="Почту поменять нельзя: от неё зависит статус студента и билеты" />
        <Button type="submit" loading={!!profile.busy}>Сохранить изменения</Button>
      </form>
      <ServerResponse result={profile.result} />

      <Section>Сменить пароль</Section>
      <form onSubmit={savePassword} noValidate>
        <PasswordInput label="Текущий пароль" name="current_password" value={pass.current_password} onChange={v => setPass(p => ({ ...p, current_password: v }))} error={password.fields.current_password} />
        <PasswordInput label="Новый пароль" name="new_password" value={pass.new_password} onChange={v => setPass(p => ({ ...p, new_password: v }))} error={password.fields.new_password} help="Минимум 6 символов" />
        <Button type="submit" variant="ghost" loading={!!password.busy}>Сменить пароль</Button>
      </form>
      <ServerResponse result={password.result} />
      <LinkButton onClick={() => go('profile')}>← Профиль</LinkButton>
    </>
  )
}

// ---------- Удалить аккаунт: DELETE /api/me { password } ----------
export function LiveDeleteAccount() {
  const auth = useAuth()
  const [password, setPassword] = useState('')
  const { run, result, busy, fields } = useAction()
  if (!auth.ready) return <Spinner />
  if (!auth.user) return <><h1 className="page">Удалить аккаунт</h1><Button onClick={() => go('login')}>Войти</Button></>
  const submit = async e => {
    e.preventDefault()
    const res = await run('DELETE', '/me', { password }, 'Аккаунт удалён')
    if (res) setTimeout(() => { auth.logout(); go('home') }, 1200)
  }
  return (
    <>
      <h1 className="page">Удалить аккаунт</h1>
      <Note>Имя, почта и телефон будут стёрты. Билеты на прошедшие ивенты останутся у организаторов. Это нельзя отменить.</Note>
      <form onSubmit={submit} noValidate>
        <PasswordInput label="Введи пароль для подтверждения" value={password} onChange={setPassword} error={fields.password} />
        <Button type="submit" variant="danger" loading={!!busy}>Удалить навсегда</Button>
        <LinkButton onClick={() => go('profile')}>Отмена</LinkButton>
      </form>
      <ServerResponse result={result} />
    </>
  )
}

// ---------- Забыли пароль: POST /api/auth/forgot ----------
export function LiveForgot() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState(null)
  const { run, result, busy, fields } = useAction()
  const submit = async e => {
    e.preventDefault()
    if (await run('POST', '/auth/forgot', { email })) setSentTo(email.trim().toLowerCase())
  }
  return (
    <>
      <h1 className="page">Восстановить пароль</h1>
      <p className="lead">Пришлём ссылку для сброса. Письма пока приходят не на настоящую почту, а в «Почту (демо)» на этом сайте.</p>
      <form onSubmit={submit} noValidate>
        <TextInput label="Почта" name="email" type="email" required value={email} onChange={setEmail} error={fields.email} />
        <Button type="submit" loading={!!busy}>Отправить ссылку</Button>
        <LinkButton onClick={() => go('login')}>← Ко входу</LinkButton>
      </form>
      <ServerResponse result={result} />
      {sentTo && <MailLink email={sentTo} />}
    </>
  )
}

// ---------- Новый пароль по ссылке из письма: POST /api/auth/reset { token, password } ----------
export function LiveReset({ param }) {
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const { run, result, busy, fields } = useAction()
  if (!param) {
    return (
      <>
        <h1 className="page">Новый пароль</h1>
        <Empty icon="✉" title="Откройте ссылку из письма">Сначала запросите сброс на экране «Забыли пароль».</Empty>
        <Button onClick={() => go('forgot')}>Забыли пароль</Button>
      </>
    )
  }
  const submit = async e => {
    e.preventDefault()
    if (await run('POST', '/auth/reset', { token: param, password })) setDone(true)
  }
  return (
    <>
      <h1 className="page">Новый пароль</h1>
      {!done && (
        <form onSubmit={submit} noValidate>
          <PasswordInput label="Новый пароль" value={password} onChange={setPassword} error={fields.password} help="Минимум 6 символов" />
          <Button type="submit" loading={!!busy}>Сохранить пароль</Button>
        </form>
      )}
      <ServerResponse result={result} />
      {done && <Button onClick={() => go('login')}>Войти</Button>}
      {result && result.status >= 400 && <Button variant="ghost" onClick={() => go('forgot')}>Запросить новую ссылку</Button>}
    </>
  )
}

// ---------- Подтверждение почты по ссылке: POST /api/auth/verify-email { token } ----------
export function LiveVerify({ param }) {
  const auth = useAuth()
  const { run, result } = useAction()
  const sent = useRef(false)
  useEffect(() => {
    if (!param || sent.current) return
    sent.current = true // ссылка одноразовая: отправляем ровно один раз
    run('POST', '/auth/verify-email', { token: param }).then(res => res && auth.user && auth.refresh())
  }, [param])
  return (
    <>
      <h1 className="page">Подтверждение почты</h1>
      {!param ? <Empty icon="✉" title="Откройте ссылку из письма">Письмо «Подтвердите почту» приходит после регистрации.</Empty>
        : !result ? <Spinner /> : <ServerResponse result={result} />}
      <Button variant="ghost" onClick={() => go(auth.user ? 'profile' : 'login')}>{auth.user ? 'В профиль' : 'Войти'}</Button>
    </>
  )
}
