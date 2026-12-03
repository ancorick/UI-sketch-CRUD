// =====================================================================
//  Живые экраны для гостя и студента: лента ивентов, поиск, страница ивента + запись,
//  билеты, лента постов, отзыв, «Почта (демо)».
//  Параметр из адреса (#/event/12) приходит в prop «param».
// =====================================================================
import { useEffect, useMemo, useState } from 'react'
import { go } from '../nav'
import { useAuth } from '../auth'
import { fmtDate, fmtDateTime, LABELS, money } from '../mock'
import { Badge, Button, Card, Chip, Empty, KeyValue, LinkButton, Modal, Note, Qr, Rating, Row, SearchInput, Section, Segmented, Spinner, Tabs, TextArea, TextInput } from '../ui'
import { MailLink } from './account'
import { DoneToast, LoadGate, ServerResponse, ticketParam, useAction, useApi } from './kit'

const SEES_STUDENT_EVENTS = ['student', 'teacher', 'staff', 'admin']
const CREATORS = ['teacher', 'staff', 'admin']
// Куда вести автора, чтобы править ивент
export const editPath = (user, id) => (user?.role === 'teacher' ? ['t-event-form', id] : ['s-event-form', id])

// Публичная карточка ивента. Свой ивент (is_mine) — клик ведёт в редактирование.
export function LiveEventCard({ event: e }) {
  const auth = useAuth()
  const open = () => (e.is_mine ? go(...editPath(auth.user, e.id)) : go('event', e.id))
  return (
    <Card image="картинка ивента" onClick={open}
      imageBadges={<>
        {e.is_mine && <Badge tone="good">★ Мой ивент</Badge>}
        {e.students_only && <Badge>Только студентам</Badge>}
        {e.status && e.status !== 'published' && <Badge dash>{LABELS.event_status[e.status]}</Badge>}
        <span className="card-arrow" aria-hidden>↗</span>
      </>}>
      {e.kind && e.kind !== 'event' && <Badge dark>{LABELS.event_kind[e.kind]}</Badge>}
      <h3>{e.title || 'Без названия'}</h3>
      <div className="meta">{fmtDate(e.event_date, e.event_time)}{e.place && ' · ' + e.place}</div>
      {e.kind !== 'event' && e.author_name && <div className="meta">Ведёт: {e.author_name}</div>}
      <span className="price">{money(e.price)}</span>
      {e.is_full && <span className="price" style={{ marginLeft: 6, borderStyle: 'dashed' }}>Мест нет</span>}
      {e.is_mine && <div className="hint" style={{ margin: '8px 0 0' }}>Ваш ивент · нажмите, чтобы открыть и редактировать</div>}
    </Card>
  )
}

const EventGrid = ({ list, empty }) => (list.length
  ? <div className="grid g3">{list.map(e => <LiveEventCard key={e.id} event={e} />)}</div>
  : <Empty icon="▤" title="Пока нет ивентов">{empty || 'Загляни позже: новые ивенты анонсируем в ленте.'}</Empty>)

// ---------- Главная: GET /api/events (+ вкладки) ----------
export function LiveHome() {
  const auth = useAuth()
  const role = auth.user?.role
  const [tab, setTab] = useState('all')
  const path = tab === 'mine' ? '/events/manage?mine=true' : tab === 'stu' ? '/events?audience=students' : '/events'
  const state = useApi(path)
  const tabs = [['all', 'Все'], ['stu', 'Для студентов']]
  if (CREATORS.includes(role)) tabs.push(['mine', '★ Мои ивенты'])
  return (
    <>
      <h1 className="page">Найди <span className="accent">своё дело</span></h1>
      <p className="lead">Ивенты и занятия Picsart Academy: выбрать профессию и стать востребованным специалистом.</p>
      {SEES_STUDENT_EVENTS.includes(role) && <Tabs value={tab} onChange={setTab} items={tabs} />}
      {tab === 'mine' && <Note>Здесь все ваши ивенты, включая черновики и те, что на проверке у админа. Нажмите на карточку, чтобы открыть и редактировать.</Note>}
      <LoadGate state={state}>{list => <EventGrid list={list} />}</LoadGate>
    </>
  )
}

// ---------- Поиск: GET /api/events?q=&price=&format=&tag= + GET /api/events/tags ----------
export function LiveSearch() {
  const [q, setQ] = useState('')
  const [price, setPrice] = useState('any')
  const [format, setFormat] = useState('any')
  const [tag, setTag] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t) }, [q])
  const params = new URLSearchParams()
  if (debounced) params.set('q', debounced)
  if (price !== 'any') params.set('price', price)
  if (format !== 'any') params.set('format', format)
  if (tag) params.set('tag', tag)
  const state = useApi('/events' + (params.size ? '?' + params : ''))
  const tags = useApi('/events/tags')
  const filtered = debounced || price !== 'any' || format !== 'any' || tag
  return (
    <>
      <h1 className="page">Поиск</h1>
      <p className="lead">Найди ивент под себя: тема, формат, цена.</p>
      <SearchInput hero placeholder="Что ищешь? Например: дизайн, IT, онлайн" value={q} onChange={setQ} />
      <div className="filters">
        <Segmented items={[['any', 'Любая'], ['free', 'Бесплатно'], ['paid', 'Платные']]} value={price} onChange={setPrice} />
        <Segmented items={[['any', 'Любой'], ['online', 'Онлайн'], ['offline', 'Офлайн']]} value={format} onChange={setFormat} />
      </div>
      {tags.data && (
        <div className="chips">
          {tags.data.map(t => <Chip key={t.tag} on={tag === t.tag} onClick={() => setTag(tag === t.tag ? '' : t.tag)}>{t.tag} · {t.events}</Chip>)}
        </div>
      )}
      <LoadGate state={state}>{list => (
        <>
          <Section>Найдено: {list.length}</Section>
          {list.length ? <EventGrid list={list} />
            : <Empty icon="⌕" title="Ничего не нашли" action={filtered && <Button variant="ghost" onClick={() => { setQ(''); setPrice('any'); setFormat('any'); setTag('') }}>Сбросить поиск</Button>}>
              Попробуй другое слово или сбрось фильтры.
            </Empty>}
        </>
      )}</LoadGate>
    </>
  )
}

// ---------- Страница ивента: GET /api/events/:id + запись POST /api/events/:id/registrations ----------
export function LiveEvent({ param, openRegister }) {
  const auth = useAuth()
  const state = useApi(param ? `/events/${param}` : null)
  const [registering, setRegistering] = useState(!!openRegister)
  if (!param) return <><h1 className="page">Ивент</h1><Empty icon="▤" title="Ивент не выбран">Откройте ивент из ленты.</Empty><Button onClick={() => go('home')}>К ивентам</Button></>
  return (
    <LoadGate title="Ивент" state={state}>{e => (
      <>
        <LinkButton onClick={() => go('home')}>← Все ивенты</LinkButton>
        <div className="bigpic">картинка ивента</div>
        <div style={{ margin: '12px 0' }}>
          {e.kind !== 'event' && <Badge dark>{LABELS.event_kind[e.kind]}</Badge>}
          {e.students_only && <Badge>Только студентам</Badge>}
          {e.status !== 'published' && <Badge dash>{LABELS.event_status[e.status]}</Badge>}
          {e.is_mine && <Badge tone="good">★ Это ваш ивент</Badge>}
        </div>
        <h1 className="page">{e.title}</h1>
        <KeyValue k="Когда">{fmtDate(e.event_date, e.event_time)}</KeyValue>
        <KeyValue k="Где">{e.place}{e.is_online && ' · онлайн'}</KeyValue>
        <KeyValue k="Цена">{money(e.price)}</KeyValue>
        {e.author_name && <KeyValue k="Ведёт">{e.author_name}</KeyValue>}
        {e.tags?.length > 0 && <div className="chips">{e.tags.map(t => <Chip key={t}>{t}</Chip>)}</div>}
        <Section>О чём речь</Section>
        <p style={{ whiteSpace: 'pre-wrap' }}>{e.about || 'Описание появится позже.'}</p>

        {e.status === 'cancelled' && <Note><b>Ивент отменён.</b> {e.cancel_reason}</Note>}
        {e.review_note && e.status === 'draft' && <Note>↩ Админ вернул на доработку: {e.review_note}</Note>}

        {e.can_manage && (
          <div className="acts">
            <Button onClick={() => go(...editPath(auth.user, e.id))}>Редактировать</Button>
            <Button variant="ghost" onClick={() => go('s-attendees', e.id)}>Участники</Button>
            {e.status !== 'draft' && <Button variant="ghost" onClick={() => go('s-event-stats', e.id)}>Статистика</Button>}
          </div>
        )}
        {e.my_registration ? (
          <Note solid>
            Ты записан · билет {e.my_registration.code}
            <div style={{ marginTop: 8 }}><Button size="sm" onClick={() => go('ticket', e.my_registration.code)}>Открыть билет</Button></div>
          </Note>
        ) : e.status === 'published' && (
          e.is_full ? <Note>Все места заняты. Следи за новыми ивентами в ленте.</Note>
            : <Button onClick={() => setRegistering(true)}>Зарегистрироваться</Button>
        )}
        {registering && <RegisterModal event={e} onClose={() => setRegistering(false)} onDone={state.reload} />}
      </>
    )}</LoadGate>
  )
}

// Модалка записи. Гость: имя, фамилия, почта (+ телефон и «откуда», если ивент их спрашивает).
function RegisterModal({ event: e, onClose, onDone }) {
  const auth = useAuth()
  const u = auth.user
  const pub = useApi('/settings/public')
  const [form, setForm] = useState({ first_name: u?.first_name || '', last_name: u?.last_name || '', email: u?.email || '', phone: '', source: '' })
  const [ticket, setTicket] = useState(null)
  const [sentTo, setSentTo] = useState(null)
  const { run, result, busy, fields } = useAction()
  const set = k => v => setForm(f => ({ ...f, [k]: v }))
  const accountOnly = pub.data && !pub.data.guest_registration_enabled && !u

  const submit = async ev => {
    ev.preventDefault()
    const body = { first_name: form.first_name, last_name: form.last_name, email: form.email }
    if (e.ask_phone) body.phone = form.phone
    if (e.ask_source) body.source = form.source
    const res = await run('POST', `/events/${e.id}/registrations`, body)
    if (res) { setTicket(res.data.ticket); setSentTo(u?.email || form.email.trim().toLowerCase()); onDone() }
  }

  return (
    <Modal title={sentTo ? 'Готово' : 'Регистрация'} onClose={onClose}>
      {!sentTo && <div className="meta" style={{ marginBottom: 10 }}>{e.title} · {fmtDate(e.event_date, e.event_time)}</div>}
      {accountOnly ? (
        <>
          <Note>Сейчас записаться можно только с аккаунтом (так настроил админ).</Note>
          <Button onClick={() => go('login')}>Войти</Button>
        </>
      ) : !sentTo ? (
        <form onSubmit={submit} noValidate>
          <div className="cols2">
            <TextInput label="Имя" name="first_name" required value={form.first_name} onChange={set('first_name')} error={fields.first_name} />
            <TextInput label="Фамилия" name="last_name" required value={form.last_name} onChange={set('last_name')} error={fields.last_name} />
          </div>
          <TextInput label="Почта" name="email" type="email" required value={form.email} onChange={set('email')} error={fields.email}
            disabled={!!u} help={u ? 'Билет придёт на почту аккаунта' : 'Сюда придёт QR-код'} />
          {e.ask_phone && <TextInput label="Телефон" name="phone" type="tel" required value={form.phone} onChange={set('phone')} error={fields.phone} />}
          {e.ask_source && <TextInput label="Откуда узнал(а) о нас" name="source" value={form.source} onChange={set('source')} error={fields.source} />}
          <Button type="submit" loading={!!busy}>Зарегистрироваться</Button>
          {!u && <p className="hint">Аккаунт нужен только для постоянной рассылки. Билет можно получить и без него.</p>}
        </form>
      ) : null}
      <ServerResponse result={result} />
      {sentTo && (
        <>
          {ticket && <Button onClick={() => go('ticket', `${ticket.code},${encodeURIComponent(ticket.email)}`)}>Открыть билет</Button>}
          <MailLink email={sentTo} />
          <LinkButton onClick={onClose}>Закрыть</LinkButton>
        </>
      )}
    </Modal>
  )
}

// ---------- Мои билеты: GET /api/me/tickets ----------
export function LiveTickets() {
  const auth = useAuth()
  const state = useApi(auth.user ? '/me/tickets' : null)
  if (!auth.ready) return <Spinner />
  if (!auth.user) {
    return (
      <>
        <h1 className="page">Мои билеты</h1>
        <Empty icon="▣" title="Ты не вошёл">Билет всегда приходит на почту. Найти его можно по коду и почте.</Empty>
        <Button onClick={() => go('ticket-lookup')}>Найти билет по коду</Button>
        <Button variant="ghost" onClick={() => go('login')}>Войти</Button>
      </>
    )
  }
  return (
    <LoadGate title="Мои билеты" state={state}>{list => (
      <>
        <h1 className="page">Мои билеты</h1>
        {!list.length ? <Empty icon="▣" title="Билетов пока нет">Зарегистрируйся на ивент: билет придёт на почту и появится здесь.</Empty> : (
          <div className="grid g3">
            {list.map(t => (
              <Card key={t.id} onClick={() => go('ticket', t.code)}>
                {t.event_status === 'cancelled' && <Badge dash>Ивент отменён</Badge>}
                {t.event_status === 'done' && <Badge>Прошёл</Badge>}
                {t.status === 'cancelled' && <Badge dash>Аннулирован</Badge>}
                <h3>{t.title}</h3>
                <div className="meta">{fmtDate(t.event_date, t.event_time)} · {t.place}</div>
                <span className="price">{t.event_status === 'done' ? (t.checked_in_at ? 'Ты был(а) на ивенте' : 'Ивент прошёл') : 'Открыть билет'}</span>
              </Card>
            ))}
          </div>
        )}
      </>
    )}</LoadGate>
  )
}

// ---------- Найти билет по коду: → #/ticket/КОД,почта ----------
export function LiveTicketLookup() {
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const submit = e => { e.preventDefault(); if (code.trim() && email.trim()) go('ticket', `${code.trim().toUpperCase()},${encodeURIComponent(email.trim().toLowerCase())}`) }
  return (
    <>
      <h1 className="page">Найти билет по коду</h1>
      <p className="lead">Код есть в письме под QR.</p>
      <form onSubmit={submit} noValidate>
        <TextInput label="Код билета" name="code" required value={code} onChange={setCode} placeholder="EH-XXXXXXXX" />
        <TextInput label="Почта" name="email" type="email" required value={email} onChange={setEmail} help="Почта, на которую брали билет" />
        <Button type="submit">Найти билет</Button>
      </form>
    </>
  )
}

// ---------- Билет: GET /api/registrations/lookup?code=&email= (или из /api/me/tickets) ----------
export function LiveTicket({ param }) {
  const auth = useAuth()
  const { code, email } = ticketParam(param)
  // Без почты в адресе — ищем среди своих билетов (нужно войти)
  const mine = useApi(code && !email && auth.user ? '/me/tickets' : null)
  const lookup = useApi(code && email ? `/registrations/lookup?code=${encodeURIComponent(code)}&email=${encodeURIComponent(email)}` : null)
  if (!code) return <LiveTicketLookup />
  if (!email && !auth.user) return auth.ready ? <LiveTicketLookup /> : <Spinner />

  const state = email ? lookup : mine
  return (
    <LoadGate title="Билет" state={state}>{data => {
      const t = email ? data : (() => {
        const r = data.find(x => x.code === code)
        return r && { code: r.code, first_name: r.first_name, last_name: r.last_name, email: auth.user.email, status: r.status, checked_in_at: r.checked_in_at, event: { id: r.event_id, title: r.title, event_date: r.event_date, event_time: r.event_time, place: r.place, status: r.event_status } }
      })()
      if (!t) return <><h1 className="page">Билет</h1><Empty icon="▣" title="Билет не найден">Проверьте код и почту.</Empty><Button onClick={() => go('ticket-lookup')}>Найти билет по коду</Button></>
      const cancelled = t.event.status === 'cancelled' || t.status === 'cancelled'
      return (
        <>
          <h1 className="page">Билет</h1>
          <div className="mail">
            <div className="hd">Билет · Event Hub<br /><b className="subj">{t.event.title}</b></div>
            {t.event.status === 'cancelled' && <div className="note"><b>Ивент отменён.</b> Подробности пришли письмом.</div>}
            {t.status === 'cancelled' && <div className="note">Билет аннулирован.</div>}
            {t.checked_in_at && <div className="note">Билет уже использован на входе.</div>}
            <div style={{ opacity: cancelled ? 0.35 : 1 }}><Qr seed={t.code} /></div>
            <div className="meta mono" style={{ textAlign: 'center', marginBottom: 8 }}>{t.code}</div>
            <KeyValue k="Имя">{t.first_name} {t.last_name}</KeyValue>
            <KeyValue k="Время">{fmtDate(t.event.event_date, t.event.event_time)}</KeyValue>
            <KeyValue k="Адрес">{t.event.place}</KeyValue>
          </div>
          <p className="hint">Покажи QR на входе. Больше ничего не нужно.</p>
          {(t.checked_in_at || t.event.status === 'done') && (
            <Button onClick={() => go('feedback', `${t.code},${encodeURIComponent(t.email)}`)}>Оценить ивент</Button>
          )}
          <Button variant="ghost" onClick={() => go('event', t.event.id)}>Страница ивента</Button>
        </>
      )
    }}</LoadGate>
  )
}

// ---------- Лента: GET /api/posts + лайк POST/DELETE /api/posts/:id/like ----------
export function LiveFeed() {
  const auth = useAuth()
  const state = useApi('/posts')
  const { run, result } = useAction()
  const like = async p => {
    if (!auth.user) { go('login'); return }
    if (await run(p.liked_by_me ? 'DELETE' : 'POST', `/posts/${p.id}/like`, undefined, p.liked_by_me ? 'Лайк убран' : 'Лайк поставлен', 'like' + p.id)) state.reload()
  }
  return (
    <LoadGate title="Лента" state={state}>{posts => (
      <>
        <h1 className="page">Лента</h1>
        <p className="lead">Новости организаторов, истории выпускников и анонсы.</p>
        <ServerResponse result={result && result.status >= 400 ? result : null} />
        {!posts.length && <Empty icon="≡" title="Постов пока нет">Здесь появятся новости, анонсы и истории выпускников.</Empty>}
        {posts.map(p => (
          <Card key={p.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <div><div style={{ fontWeight: 800 }}>{p.author_name}</div><div className="meta">{p.author_title}{p.author_title && ' · '}{fmtDateTime(p.published_at)}</div></div>
              <Badge dark>{LABELS.post_type[p.type]}</Badge>
            </div>
            {(p.pinned || p.students_only) && <div style={{ marginTop: 6 }}>{p.pinned && <Badge>Закреплено</Badge>}{p.students_only && <Badge>Только студентам</Badge>}</div>}
            <p className="post-text">{p.text}</p>
            {p.event_id && <Button size="sm" variant="ghost" onClick={() => go('event', p.event_id)}>Открыть ивент: {p.event_title}</Button>}
            <div className="acts">
              <Chip on={p.liked_by_me} onClick={() => like(p)}>{p.liked_by_me ? '♥' : '♡'} {p.likes}</Chip>
              {!auth.user && <span className="meta">Лайкать можно с аккаунтом</span>}
            </div>
          </Card>
        ))}
      </>
    )}</LoadGate>
  )
}

// ---------- Отзыв: GET /api/feedback/by-ticket, POST /api/feedback, PATCH /api/feedback/:id ----------
export function LiveFeedback({ param }) {
  const auth = useAuth()
  const fromUrl = ticketParam(param)
  const [code, setCode] = useState(fromUrl.code)
  const [email, setEmail] = useState(fromUrl.email)
  const [ticket, setTicket] = useState(fromUrl.code && (fromUrl.email || auth.user) ? fromUrl : null)
  const qs = ticket ? `code=${encodeURIComponent(ticket.code)}${ticket.email ? '&email=' + encodeURIComponent(ticket.email) : ''}` : null
  const existing = useApi(qs ? `/feedback/by-ticket?${qs}` : null)
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const { run, result, busy, fields } = useAction()
  const fb = existing.data
  useEffect(() => { if (fb) { setRating(fb.rating); setText(fb.text) } }, [fb])

  if (!ticket) {
    return (
      <>
        <h1 className="page">Оценить ивент</h1>
        <p className="lead">Ссылка на отзыв приходит в письме «после ивента». Или введите код билета и почту.</p>
        <form onSubmit={e => { e.preventDefault(); setTicket({ code: code.trim().toUpperCase(), email: email.trim().toLowerCase() }) }} noValidate>
          <TextInput label="Код билета" name="code" required value={code} onChange={setCode} />
          <TextInput label="Почта" name="email" type="email" required value={email} onChange={setEmail} />
          <Button type="submit">Дальше</Button>
        </form>
      </>
    )
  }
  if (existing.loading) return <Spinner />
  const notFoundTicket = existing.error && existing.error.message === 'Билет не найден'
  if (notFoundTicket) return <><h1 className="page">Оценить ивент</h1><ServerResponse result={{ status: 404, message: existing.error.message }} /><Button variant="ghost" onClick={() => setTicket(null)}>Ввести другой код</Button></>

  const submit = async e => {
    e.preventDefault()
    const body = { code: ticket.code, ...(ticket.email && { email: ticket.email }), rating, text }
    const res = fb ? await run('PATCH', `/feedback/${fb.id}`, body, 'Отзыв обновлён') : await run('POST', '/feedback', body, 'Спасибо за отзыв!')
    if (res) existing.reload()
  }
  return (
    <>
      <h1 className="page">{fb ? 'Твой отзыв' : 'Как прошло?'}</h1>
      <p className="lead">Отзыв видят только организаторы. Изменить его можно в любой момент.</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label>Оценка *</label>
          <Rating value={rating} onChange={setRating} />
          {fields.rating && <span className="err">{fields.rating}</span>}
        </div>
        <TextArea label="Комментарий" name="text" value={text} onChange={setText} error={fields.text} help="Что понравилось и что улучшить (необязательно)" />
        <Button type="submit" loading={!!busy}>{fb ? 'Сохранить изменения' : 'Отправить'}</Button>
      </form>
      <ServerResponse result={result} />
    </>
  )
}

// ---------- Почта (демо): GET /api/dev/mail?to= ----------
// Все письма, которые «отправил» сервер. Настоящей отправки нет — так работают Mailpit/MailHog при разработке.
const MAIL_KIND = { ticket: 'Билет', remind: 'Напоминание', after: 'После ивента', cancel: 'Отмена ивента', test: 'Тест', reset: 'Сброс пароля', verify: 'Подтверждение почты', account: 'Аккаунт' }
export function LiveMailbox({ param }) {
  const auth = useAuth()
  const initial = param ? decodeURIComponent(param) : auth.user?.email || ''
  const [to, setTo] = useState(initial)
  const [debounced, setDebounced] = useState(initial)
  const [openId, setOpenId] = useState(null)
  useEffect(() => { const t = setTimeout(() => setDebounced(to.trim().toLowerCase()), 300); return () => clearTimeout(t) }, [to])
  const state = useApi('/dev/mail' + (debounced ? '?to=' + encodeURIComponent(debounced) : ''))
  const { run, result } = useAction()
  const open = useMemo(() => state.data?.find(m => m.id === openId), [state.data, openId])
  const follow = link => { window.location.hash = link.replace(/^#/, '') }

  return (
    <>
      <h1 className="page">Почта (демо)</h1>
      <Note>Письма не уходят на настоящую почту: сервер кладёт их в таблицу <b>mail_outbox</b>, а мы показываем их здесь. Это инструмент разработки — ящик открыт без входа.</Note>
      <TextInput label="Чья почта" name="to" type="email" value={to} onChange={setTo} help="Пусто — все письма" />
      <ServerResponse result={result} />
      <LoadGate state={state}>{mails => (
        <>
          <Section>Писем: {mails.length}</Section>
          {!mails.length && <Empty icon="✉" title="Писем нет">Запишитесь на ивент, зарегистрируйтесь или нажмите «Забыли пароль» — письмо появится здесь.</Empty>}
          {mails.map(m => (
            <Row key={m.id} title={<button type="button" className="linklike" onClick={() => setOpenId(m.id === openId ? null : m.id)}>{m.subject}</button>}
              meta={<>{m.to_email} · {fmtDateTime(m.created_at)}</>}
              side={<Badge>{MAIL_KIND[m.kind] || m.kind}</Badge>}>
              {open?.id === m.id && (
                <div className="mail" style={{ marginTop: 8 }}>
                  <div className="hd">От: Event Hub · Кому: {m.to_email}<br /><b className="subj">Тема: {m.subject}</b></div>
                  <p style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{m.body}</p>
                  {m.link?.startsWith('#/ticket/') && <Qr seed={m.link.split('/')[2].split(',')[0]} />}
                  {m.link && <Button onClick={() => follow(m.link)}>{m.link_label || 'Открыть'}</Button>}
                </div>
              )}
            </Row>
          ))}
          {mails.length > 0 && !debounced && (
            <Button variant="ghost" onClick={async () => { if (await run('DELETE', '/dev/mail', undefined, 'Ящик очищен')) { setOpenId(null); state.reload() } }}>Очистить ящик</Button>
          )}
          <Button variant="ghost" onClick={state.reload}>Обновить</Button>
        </>
      )}</LoadGate>
      <DoneToast result={result} />
    </>
  )
}
