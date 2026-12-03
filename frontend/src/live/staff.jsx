// =====================================================================
//  Живые экраны организатора и преподавателя (и админа — он умеет всё то же).
//  Преподаватель видит и правит только СВОИ ивенты — это проверяет сервер (403 «Это не ваш ивент»).
// =====================================================================
import { useEffect, useMemo, useState } from 'react'
import { go } from '../nav'
import { useAuth } from '../auth'
import { fmtDate, fmtDateTime, fullName, LABELS } from '../mock'
import {
  Badge, Button, Card, Checkbox, Empty, Funnel, KeyValue, LinkButton, Modal, Note, Progress, Rating, Row,
  SearchInput, Section, Select, StatusBadge, Switch, Tabs, TextArea, TextInput, Tiles,
} from '../ui'
import { DoneToast, LoadGate, RoleGate, ServerResponse, timeValue, useAction, useApi } from './kit'
import { editPath } from './public'

// ===================== Ивенты: список с действиями по статусу =====================
// mode: teacher (t-events) | staff (s-events) | admin (a-events)
export function LiveManageEvents({ mode = 'staff' }) {
  const who = mode === 'admin' ? 'admin' : 'creator'
  const title = mode === 'teacher' ? 'Мои ивенты и занятия' : mode === 'admin' ? 'Все ивенты' : 'Ивенты'
  return <RoleGate who={who} title={title}><ManageEvents mode={mode} title={title} /></RoleGate>
}

function ManageEvents({ mode, title }) {
  const auth = useAuth()
  const teacher = auth.user.role === 'teacher'
  const admin = auth.user.role === 'admin'
  const [tab, setTab] = useState(mode === 'admin' ? 'pending' : 'all')
  const params = new URLSearchParams()
  if (tab === 'mine') params.set('mine', 'true')
  else if (tab !== 'all') params.set('status', tab)
  const state = useApi('/events/manage' + (params.size ? '?' + params : ''))
  const { run, result, busy } = useAction()
  const [reasonFor, setReasonFor] = useState(null)   // { event, action: 'cancel' | 'reject' }
  const [reason, setReason] = useState('')
  const [deleting, setDeleting] = useState(null)

  const act = async (e, method, action, body, message) => {
    const res = await run(method, `/events/${e.id}${action ? '/' + action : ''}`, body, message, action + e.id)
    if (res) state.reload()
    return res
  }
  const tabs = [['all', 'Все']]
  if (!teacher) tabs.push(['mine', '★ Мои'])
  tabs.push(['draft', 'Черновики'], ['pending', 'На проверке'], ['published', 'Опубликованы'], ['done', 'Прошли'], ['cancelled', 'Отменены'])
  const newPath = teacher ? 't-event-form' : 's-event-form'

  return (
    <>
      <h1 className="page">{title}</h1>
      {teacher && <p className="lead">Занятия, консультации и мероприятия, которые вы проводите. Студенты видят их после одобрения админом.</p>}
      <Button onClick={() => go(newPath, 'new')}>{teacher ? '+ Новое занятие или ивент' : '+ Создать ивент'}</Button>
      <Tabs value={tab} onChange={setTab} items={tabs} />
      <ServerResponse result={result} />
      <LoadGate state={state}>{list => (!list.length
        ? <Empty icon="▤" title="Здесь пока пусто">Создай ивент — он сохранится черновиком.</Empty>
        : (
          <div className="grid g3">
            {list.map(e => {
              const hasRegs = e.registered_count > 0
              const b = key => busy === key + e.id
              return (
                <Card key={e.id}>
                  <StatusBadge kind="event_status" value={e.status} />
                  {e.kind !== 'event' && <Badge dark>{LABELS.event_kind[e.kind]}</Badge>}
                  {e.is_mine && <Badge tone="good">★ Мой</Badge>}
                  <Badge>{e.students_only ? 'Для студентов' : 'Открытый'}</Badge>
                  <h3>{e.title || 'Без названия'}</h3>
                  <div className="meta">{fmtDate(e.event_date, e.event_time)}{e.place && ' · ' + e.place}</div>
                  {!e.is_mine && e.author_name && <div className="meta">Автор: {e.author_name}</div>}
                  <div className="meta" style={{ marginTop: 4 }}>Записались: <b>{e.registered_count} / {e.capacity}</b> · Пришли: <b>{e.checked_in_count}</b></div>
                  {e.status === 'pending' && <div className="meta" style={{ marginTop: 4 }}>Ждёт одобрения админа</div>}
                  {e.review_note && e.status === 'draft' && <div className="meta" style={{ marginTop: 4 }}>↩ Вернули на доработку: {e.review_note}</div>}
                  <div className="acts">
                    {e.status !== 'cancelled' && <Button size="sm" onClick={() => go(...editPath(auth.user, e.id))}>Править</Button>}
                    <Button size="sm" variant="ghost" onClick={() => go('s-attendees', e.id)}>Участники</Button>
                    {e.status === 'draft' && <Button size="sm" variant="ghost" loading={b('publish')} onClick={() => act(e, 'POST', 'publish', {})}>{admin ? 'Опубликовать' : 'Отправить на проверку'}</Button>}
                    {e.status === 'pending' && !admin && <Button size="sm" variant="ghost" loading={b('withdraw')} onClick={() => act(e, 'POST', 'withdraw', {}, 'Забрали с проверки: снова черновик')}>Забрать с проверки</Button>}
                    {admin && e.status === 'pending' && <>
                      <Button size="sm" loading={b('approve')} onClick={() => act(e, 'POST', 'approve', {}, 'Одобрено и опубликовано')}>Одобрить</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setReasonFor({ event: e, action: 'reject' }); setReason('') }}>Вернуть</Button>
                    </>}
                    {e.status === 'published' && !hasRegs && <Button size="sm" variant="ghost" loading={b('unpublish')} onClick={() => act(e, 'POST', 'unpublish', {}, 'Скрыт: снова черновик')}>Скрыть</Button>}
                    {e.status === 'published' && <Button size="sm" variant="ghost" loading={b('remind')} onClick={() => act(e, 'POST', 'remind', {})}>Напомнить</Button>}
                    {e.status === 'published' && <Button size="sm" variant="ghost" loading={b('complete')} onClick={() => act(e, 'POST', 'complete', {})}>Завершить</Button>}
                    {['published', 'pending'].includes(e.status) && hasRegs && <Button size="sm" variant="danger" onClick={() => { setReasonFor({ event: e, action: 'cancel' }); setReason('') }}>Отменить</Button>}
                    {!teacher && <Button size="sm" variant="ghost" loading={b('duplicate')} onClick={() => act(e, 'POST', 'duplicate', {}, 'Копия создана (черновик)')}>Копия</Button>}
                    {!hasRegs && <Button size="sm" variant="danger" onClick={() => setDeleting(e)}>Удалить</Button>}
                    {e.status !== 'draft' && <Button size="sm" variant="ghost" onClick={() => go('s-event-stats', e.id)}>Статистика</Button>}
                  </div>
                </Card>
              )
            })}
          </div>
        ))}</LoadGate>
      {reasonFor && (
        <Modal title={reasonFor.action === 'cancel' ? 'Отменить ивент?' : 'Вернуть на доработку'} onClose={() => setReasonFor(null)}>
          {reasonFor.action === 'cancel' && <Note>Билеты останутся с пометкой «ивент отменён», гостям уйдёт письмо</Note>}
          <TextArea label={reasonFor.action === 'cancel' ? 'Причина отмены' : 'Что исправить (увидит автор)'} name="reason" value={reason} onChange={setReason} />
          <Button variant={reasonFor.action === 'cancel' ? 'danger' : 'primary'}
            onClick={() => { const r = reasonFor; setReasonFor(null); act(r.event, 'POST', r.action, { reason }, r.action === 'reject' ? 'Возвращено автору черновиком' : undefined) }}>
            {reasonFor.action === 'cancel' ? 'Отменить ивент' : 'Вернуть'}
          </Button>
          <LinkButton onClick={() => setReasonFor(null)}>Закрыть</LinkButton>
        </Modal>
      )}
      {deleting && (
        <Modal center title="Удалить ивент?">
          <p className="meta" style={{ marginBottom: 14 }}>«{deleting.title || 'Без названия'}». Удалить можно, только пока никто не записался.</p>
          <Button variant="danger" onClick={() => { const e = deleting; setDeleting(null); act(e, 'DELETE', '', undefined, 'Ивент удалён') }}>Удалить навсегда</Button>
          <LinkButton onClick={() => setDeleting(null)}>Отмена</LinkButton>
        </Modal>
      )}
      <DoneToast result={result} />
    </>
  )
}

// ===================== Создать / править ивент =====================
const EMPTY_EVENT = { kind: 'event', title: '', about: '', event_date: '', event_time: '', place: '', is_online: false, price: 0, capacity: '', students_only: false, tags: '', ask_phone: false, ask_source: false }

export function LiveEventForm({ param }) {
  return <RoleGate who="creator" title="Ивент"><EventForm id={param && param !== 'new' ? param : null} /></RoleGate>
}

function EventForm({ id }) {
  const auth = useAuth()
  const teacher = auth.user.role === 'teacher'
  const admin = auth.user.role === 'admin'
  const state = useApi(id ? `/events/${id}` : null)
  const [form, setForm] = useState(id ? null : { ...EMPTY_EVENT, kind: teacher ? 'lesson' : 'event', students_only: teacher })
  const { run, result, busy, fields } = useAction()
  const e = state.data
  useEffect(() => {
    if (!e) return
    setForm({
      kind: e.kind, title: e.title, about: e.about, event_date: e.event_date || '', event_time: timeValue(e.event_time), place: e.place,
      is_online: e.is_online, price: e.price, capacity: e.capacity, students_only: e.students_only, tags: (e.tags || []).join(', '),
      ask_phone: e.ask_phone, ask_source: e.ask_source,
    })
  }, [e])
  const set = k => v => setForm(f => ({ ...f, [k]: v }))
  const listPath = teacher ? 't-events' : 's-events'

  if (id && state.error) return <LoadGate title="Ивент" state={state}>{() => null}</LoadGate>
  if (!form) return <LoadGate title="Ивент" state={state}>{() => null}</LoadGate>

  // Поля → тело запроса. Пустые дата/время → null, теги из строки → массив
  const body = () => ({
    kind: form.kind, title: form.title, about: form.about, place: form.place,
    event_date: form.event_date || null, event_time: form.event_time || null,
    is_online: form.is_online, price: Number(form.price) || 0, students_only: form.students_only,
    tags: form.tags.split(',').map(t => t.trim()).filter(Boolean), ask_phone: form.ask_phone, ask_source: form.ask_source,
    ...(form.capacity !== '' && { capacity: Number(form.capacity) }),
  })
  const save = async publish => {
    const res = id ? await run('PATCH', `/events/${id}`, body(), 'Сохранено') : await run('POST', '/events', body(), 'Черновик создан')
    if (!res) return
    const newId = res.data.id
    if (publish) {
      const pub = await run('POST', `/events/${newId}/publish`, {})
      if (!pub) { if (!id) go(...editPath(auth.user, newId)); return }
      setTimeout(() => go(listPath), 900)
    } else if (!id) {
      go(...editPath(auth.user, newId))
    } else state.reload()
  }
  const status = e?.status || 'draft'
  return (
    <>
      <LinkButton onClick={() => go(listPath)}>← К списку</LinkButton>
      <h1 className="page">{id ? 'Правка ивента' : teacher ? 'Новое занятие' : 'Новый ивент'}</h1>
      {e && <div style={{ marginBottom: 10 }}><StatusBadge kind="event_status" value={e.status} /> {e.author_name && <span className="meta">Автор: {e.author_name}</span>}</div>}
      {e?.review_note && e.status === 'draft' && <Note>↩ Админ вернул на доработку: <b>{e.review_note}</b>. Исправьте и отправьте снова.</Note>}
      {teacher && e?.status === 'published' && <Note>После правки опубликованный ивент снова уйдёт на проверку админу.</Note>}
      {e?.status === 'cancelled' && <Note>Ивент отменён — править нельзя.</Note>}
      <form onSubmit={ev => { ev.preventDefault(); save(false) }} noValidate>
        <Select label="Тип" name="kind" value={form.kind} onChange={set('kind')} options={Object.entries(LABELS.event_kind)} error={fields.kind} />
        <TextInput label="Название" name="title" value={form.title} onChange={set('title')} error={fields.title} help="До 140 символов" />
        <TextArea label="Описание" name="about" value={form.about} onChange={set('about')} error={fields.about} />
        <div className="cols2">
          <TextInput label="Дата" name="event_date" type="date" value={form.event_date} onChange={set('event_date')} error={fields.event_date} />
          <TextInput label="Время" name="event_time" type="time" value={form.event_time} onChange={set('event_time')} error={fields.event_time} />
        </div>
        <TextInput label="Место" name="place" value={form.place} onChange={set('place')} error={fields.place} help="Адрес или «Онлайн»" />
        <div className="cols2">
          <TextInput label="Цена, ֏" name="price" type="number" min="0" value={form.price} onChange={set('price')} error={fields.price} help="0 = бесплатно" />
          <TextInput label="Вместимость, мест" name="capacity" type="number" min="1" value={form.capacity} onChange={set('capacity')} error={fields.capacity} help="Пусто = по умолчанию из настроек" />
        </div>
        <TextInput label="Теги (через запятую)" name="tags" value={form.tags} onChange={set('tags')} error={fields.tags} help="Помогают найти ивент в поиске" />
        <Switch label="Онлайн-ивент" checked={form.is_online} onChange={set('is_online')} />
        <Switch label="Только для студентов" checked={form.students_only} onChange={set('students_only')} />
        <Switch label="Спрашивать телефон" checked={form.ask_phone} onChange={set('ask_phone')} />
        <Switch label="Спрашивать «откуда узнали»" checked={form.ask_source} onChange={set('ask_source')} />
        {status !== 'cancelled' && (
          <div className="acts">
            <Button type="submit" variant={status === 'draft' ? 'ghost' : 'primary'} loading={!!busy}>{id ? 'Сохранить изменения' : 'Сохранить черновик'}</Button>
            {status === 'draft' && <Button type="button" loading={!!busy} onClick={() => save(true)}>{admin ? 'Опубликовать' : 'Отправить на проверку'}</Button>}
          </div>
        )}
      </form>
      <p className="hint">Опубликовать можно, когда есть название, дата и место. {admin ? 'Админ публикует сразу.' : 'Публикация — через проверку админа.'}</p>
      <ServerResponse result={result} />
    </>
  )
}

// ===================== Статистика ивента: GET /api/events/:id/stats =====================
export function LiveEventStats({ param }) {
  return <RoleGate who="creator" title="Статистика ивента"><EventPicker param={param} screen="s-event-stats" title="Статистика ивента">{id => <Stats id={id} />}</EventPicker></RoleGate>
}
function Stats({ id }) {
  const state = useApi(`/events/${id}/stats`)
  return (
    <LoadGate state={state}>{s => (
      <>
        <Tiles items={[[s.registered, 'Записались'], [s.checked_in, 'Пришли'], [s.attendance_pct, '% явка'], [s.capacity, 'Мест всего'], [s.feedback_count, 'Отзывов'], [s.sent_to_crm, 'В CRM']]} wide />
        <Section>Воронка: от записи до лида</Section>
        <Funnel stages={[['Записались', s.registered], ['Пришли', s.checked_in], ['Оставили отзыв', s.feedback_count], ['Переданы в CRM', s.sent_to_crm]]} />
        <KeyValue k="Средняя оценка">{s.feedback_avg ?? '—'}</KeyValue>
        <KeyValue k="Аннулировано билетов">{s.cancelled}</KeyValue>
        <p className="hint">Эти цифры видят только организатор и админ. Гостям статистику не показываем.</p>
      </>
    )}</LoadGate>
  )
}

// Выбор ивента (для экранов «Участники», «Статистика», «Проход»). Ивент — в адресе: #/s-attendees/12
function EventPicker({ param, screen, title, onlyPublished, children }) {
  const list = useApi('/events/manage')
  const options = (list.data || []).filter(e => !onlyPublished || e.status === 'published').map(e => [String(e.id), `${e.title || 'Без названия'} · ${fmtDate(e.event_date)}`])
  return (
    <>
      <h1 className="page">{title}</h1>
      <Select label="Ивент" name="event" placeholder="Выбери ивент" value={param || ''} onChange={v => go(screen, v)} options={options} />
      {!param ? <Empty icon="▤" title="Выбери ивент">{list.data && !options.length ? 'Ивентов пока нет.' : 'Список — ваши ивенты (у организатора и админа — все).'}</Empty> : children(param)}
    </>
  )
}

// ===================== Участники: GET /api/events/:id/registrations =====================
export function LiveAttendees({ param }) {
  return <RoleGate who="creator" title="Участники"><EventPicker param={param} screen="s-attendees" title="Участники">{id => <Attendees id={id} />}</EventPicker></RoleGate>
}
function Attendees({ id }) {
  const auth = useAuth()
  const staff = ['staff', 'admin'].includes(auth.user.role)
  const admin = auth.user.role === 'admin'
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t) }, [q])
  const state = useApi(`/events/${id}/registrations` + (debounced ? '?q=' + encodeURIComponent(debounced) : ''))
  const { run, result, busy, fields } = useAction()
  const [editing, setEditing] = useState(null)
  const act = async (method, path, body, message, key) => { if (await run(method, path, body, message, key)) state.reload() }
  return (
    <>
      <SearchInput placeholder="Поиск по имени или почте" value={q} onChange={setQ} />
      <ServerResponse result={result} />
      <LoadGate state={state}>{regs => {
        const came = regs.filter(r => r.checked_in_at).length
        return (
          <>
            <Section>Записались: {regs.length} · Пришли: {came}</Section>
            {!regs.length && <Empty icon="☰" title={debounced ? 'Не нашли' : 'Никто не записался'}>{debounced ? `Никого не нашли по запросу «${debounced}».` : 'Поделись ссылкой на ивент в ленте.'}</Empty>}
            {regs.map(r => (
              <Row key={r.id} title={<>{r.first_name} {r.last_name} {r.has_account ? '' : <span className="meta">· без аккаунта</span>}</>}
                meta={<>{r.email}{r.phone && ' · ' + r.phone}{r.source && ' · откуда: ' + r.source} · <span className="mono">{r.code}</span>{r.crm_sent_at && ' · в CRM'}</>}
                side={<>
                  {r.status === 'cancelled' ? <Badge dash>Аннулирован</Badge>
                    : r.checked_in_at ? <><Badge tone="good">Пришёл</Badge><Button size="sm" variant="ghost" loading={busy === 'out' + r.id} onClick={() => act('DELETE', `/registrations/${r.id}/check-in`, undefined, 'Отметка снята', 'out' + r.id)}>Снять</Button></>
                      : <Button size="sm" loading={busy === 'in' + r.id} onClick={() => act('POST', `/registrations/${r.id}/check-in`, {}, `Пришёл: ${r.first_name} ${r.last_name}`, 'in' + r.id)}>Отметить</Button>}
                  {staff && <Button size="sm" variant="ghost" onClick={() => setEditing({ ...r, phone: r.phone || '', source: r.source || '' })}>Правка</Button>}
                  {admin && r.status === 'active' && <Button size="sm" variant="danger" loading={busy === 'x' + r.id} onClick={() => act('POST', `/registrations/${r.id}/cancel`, {}, 'Билет аннулирован', 'x' + r.id)}>Аннулировать</Button>}
                </>} />
            ))}
          </>
        )
      }}</LoadGate>
      {editing && (
        <Modal title="Исправить данные участника" onClose={() => setEditing(null)}>
          <div className="cols2">
            <TextInput label="Имя" name="first_name" value={editing.first_name} onChange={v => setEditing(x => ({ ...x, first_name: v }))} error={fields.first_name} />
            <TextInput label="Фамилия" name="last_name" value={editing.last_name} onChange={v => setEditing(x => ({ ...x, last_name: v }))} error={fields.last_name} />
          </div>
          <TextInput label="Телефон" name="phone" value={editing.phone} onChange={v => setEditing(x => ({ ...x, phone: v }))} error={fields.phone} />
          <TextInput label="Почта" name="email" value={editing.email} disabled help="Почту не меняем: по ней билет и QR." />
          <Button onClick={() => { const r = editing; setEditing(null); act('PATCH', `/registrations/${r.id}`, { first_name: r.first_name, last_name: r.last_name, phone: r.phone || null }, 'Сохранено', 'edit' + r.id) }}>Сохранить</Button>
          <LinkButton onClick={() => setEditing(null)}>Отмена</LinkButton>
        </Modal>
      )}
      <DoneToast result={result} />
    </>
  )
}

// ===================== Проход (вход по QR): POST /api/check-in/scan =====================
export function LiveDoor({ param }) {
  return <RoleGate who="creator" title="Проход"><EventPicker param={param} screen="s-door" title="Проход" onlyPublished>{id => <Door id={id} />}</EventPicker></RoleGate>
}
function Door({ id }) {
  const [code, setCode] = useState('')
  const { run, result, busy } = useAction()
  const scan = async e => {
    e.preventDefault()
    const res = await run('POST', '/check-in/scan', { code: code.trim(), event_id: Number(id) }, r => `✓ ${r.data.name}: ${r.data.message}`)
    if (res) setCode('')
  }
  return (
    <>
      <p className="lead">Камеры в демо нет: введите код билета из письма (например, из «Почты (демо)»).</p>
      <form onSubmit={scan} noValidate>
        <TextInput label="Код билета" name="code" value={code} onChange={setCode} placeholder="EH-XXXXXXXX" autoFocus />
        <Button type="submit" loading={!!busy}>Проверить</Button>
      </form>
      {result && <div className={'door-result ' + (result.status < 300 ? 'ok' : 'bad')}>{result.status < 300 ? 'Пускаем' : 'Стоп'}</div>}
      <ServerResponse result={result} />
    </>
  )
}

// ===================== Письма: GET/PUT /api/email-templates, POST /:key/test =====================
export function LiveTemplates() {
  return <RoleGate who="staff" title="Письма"><Templates /></RoleGate>
}
function Templates() {
  const auth = useAuth()
  const state = useApi('/email-templates')
  const [key, setKey] = useState('confirm')
  const [form, setForm] = useState(null)
  const { run, result, busy, fields } = useAction()
  const tpl = state.data?.find(t => t.key === key)
  useEffect(() => { if (tpl) setForm({ subject: tpl.subject, body: tpl.body }) }, [tpl])
  return (
    <LoadGate title="Письма" state={state}>{() => (
      <>
        <h1 className="page">Письма</h1>
        <p className="lead">Три письма, которые уходят гостю. Правь текст — новые письма в «Почте (демо)» придут уже с ним.</p>
        <Tabs value={key} onChange={setKey} items={Object.entries(LABELS.template_key)} />
        {form && (
          <form onSubmit={async e => { e.preventDefault(); if (await run('PUT', `/email-templates/${key}`, form, 'Сохранено')) state.reload() }} noValidate>
            <TextInput label="Тема" name="subject" value={form.subject} onChange={v => setForm(f => ({ ...f, subject: v }))} error={fields.subject} />
            <TextArea label="Текст" name="body" value={form.body} onChange={v => setForm(f => ({ ...f, body: v }))} error={fields.body} />
            <p className="hint">Переменные: {'{name} {event} {date} {place}'}</p>
            <div className="acts">
              <Button type="submit" loading={busy === `/email-templates/${key}`}>Сохранить</Button>
              <Button type="button" variant="ghost" loading={busy === 'test'} onClick={() => run('POST', `/email-templates/${key}/test`, {}, undefined, 'test')}>Отправить тест себе</Button>
              <Button type="button" variant="ghost" onClick={() => go('mail', encodeURIComponent(auth.user.email))}>✉ Моя почта (демо)</Button>
            </div>
          </form>
        )}
        <ServerResponse result={result} />
        <DoneToast result={result} />
      </>
    )}</LoadGate>
  )
}

// ===================== Посты: GET /api/posts/manage, DELETE /api/posts/:id =====================
export function LivePosts() {
  return <RoleGate who="staff" title="Посты"><Posts /></RoleGate>
}
function Posts() {
  const auth = useAuth()
  const [tab, setTab] = useState('all')
  const state = useApi('/posts/manage' + (tab === 'all' ? '' : '?status=' + tab))
  const { run, result, busy } = useAction()
  const [deleting, setDeleting] = useState(null)
  return (
    <>
      <h1 className="page">Посты</h1>
      <Button onClick={() => go('s-post-form', 'new')}>+ Новый пост</Button>
      <Tabs value={tab} onChange={setTab} items={[['all', 'Все'], ...Object.entries(LABELS.post_status)]} />
      <ServerResponse result={result} />
      <LoadGate state={state}>{posts => (!posts.length ? <Empty icon="≡" title="Постов нет">Напиши первый анонс.</Empty> : posts.map(p => {
        const mine = p.author_id === auth.user.id || auth.user.role === 'admin'
        return (
          <Row key={p.id} title={<>{LABELS.post_type[p.type]} · {p.author_name}</>}
            meta={<>{p.text.slice(0, 140)}{p.text.length > 140 && '…'}{p.review_note && <><br />↩ {p.review_note}</>}</>}
            side={<>
              <StatusBadge kind="post_status" value={p.status} />
              <span className="meta">♥ {p.likes}</span>
              {mine && <Button size="sm" variant="ghost" onClick={() => go('s-post-form', p.id)}>Править</Button>}
              {mine && <Button size="sm" variant="danger" loading={busy === 'd' + p.id} onClick={() => setDeleting(p)}>Удалить</Button>}
            </>} />
        )
      }))}</LoadGate>
      {deleting && (
        <Modal center title="Удалить пост из ленты?">
          <p className="meta" style={{ marginBottom: 14 }}>{deleting.text.slice(0, 120)}</p>
          <Button variant="danger" onClick={async () => { const p = deleting; setDeleting(null); if (await run('DELETE', `/posts/${p.id}`, undefined, 'Пост удалён', 'd' + p.id)) state.reload() }}>Удалить навсегда</Button>
          <LinkButton onClick={() => setDeleting(null)}>Отмена</LinkButton>
        </Modal>
      )}
      <DoneToast result={result} />
    </>
  )
}

// ===================== Новый пост / правка: POST /api/posts, PATCH /api/posts/:id =====================
export function LivePostForm({ param }) {
  return <RoleGate who="staff" title="Пост"><PostForm id={param && param !== 'new' ? Number(param) : null} /></RoleGate>
}
function PostForm({ id }) {
  const auth = useAuth()
  const admin = auth.user.role === 'admin'
  const all = useApi(id ? '/posts/manage' : null)          // отдельного GET /api/posts/:id нет — берём из списка
  const events = useApi('/events/manage?status=published')
  const post = all.data?.find(p => p.id === id)
  const [form, setForm] = useState(id ? null : { type: 'announcement', text: '', author_name: '', author_title: '', event_id: '', students_only: false })
  const { run, result, busy, fields } = useAction()
  useEffect(() => {
    if (post) setForm({ type: post.type, text: post.text, author_name: post.author_name, author_title: post.author_title, event_id: post.event_id ? String(post.event_id) : '', students_only: post.students_only })
  }, [post])
  if (id && all.data && !post) return <><h1 className="page">Правка поста</h1><Empty icon="≡" title="Пост не найден" /></>
  if (!form) return <LoadGate title="Пост" state={all}>{() => null}</LoadGate>
  const set = k => v => setForm(f => ({ ...f, [k]: v }))
  const submit = async e => {
    e.preventDefault()
    const body = { ...form, event_id: form.event_id ? Number(form.event_id) : null }
    const res = id ? await run('PATCH', `/posts/${id}`, body, 'Сохранено') : await run('POST', '/posts', body, r => (r.data.status === 'published' ? 'Опубликовано' : 'Отправлено на модерацию'))
    if (res) setTimeout(() => go('s-posts'), 900)
  }
  return (
    <>
      <LinkButton onClick={() => go('s-posts')}>← Посты</LinkButton>
      <h1 className="page">{id ? 'Правка поста' : 'Новый пост'}</h1>
      {post?.review_note && <Note>↩ Модератор: {post.review_note}. Исправь и сохрани — пост снова уйдёт на проверку.</Note>}
      <form onSubmit={submit} noValidate>
        <Select label="Тип" name="type" value={form.type} onChange={set('type')} options={Object.entries(LABELS.post_type)} error={fields.type} />
        <TextArea label="Текст поста" name="text" required value={form.text} onChange={set('text')} error={fields.text} help="До 3000 символов" />
        <div className="cols2">
          <TextInput label="Подпись автора" name="author_name" value={form.author_name} onChange={set('author_name')} error={fields.author_name} help="Пусто = ваше имя" />
          <TextInput label="Должность / роль" name="author_title" value={form.author_title} onChange={set('author_title')} error={fields.author_title} />
        </div>
        <Select label="Ссылка на ивент" name="event_id" placeholder="Без ссылки на ивент" value={form.event_id} onChange={set('event_id')}
          options={(events.data || []).map(e => [String(e.id), e.title])} error={fields.event_id} />
        <Switch label="Только студентам" checked={form.students_only} onChange={set('students_only')} />
        <Button type="submit" loading={!!busy}>{id ? 'Сохранить изменения' : admin ? 'Опубликовать' : 'Отправить на модерацию'}</Button>
      </form>
      {!admin && <p className="hint">Пост уйдёт на модерацию, если это включено в настройках. Админ публикует сразу.</p>}
      <ServerResponse result={result} />
    </>
  )
}

// ===================== Отзывы: GET /api/feedback?event_id= =====================
export function LiveStaffFeedback() {
  return <RoleGate who="staff" title="Отзывы"><StaffFeedback /></RoleGate>
}
export function StaffFeedback({ canDelete }) {
  const events = useApi('/events/manage')
  const [eventId, setEventId] = useState('')
  const state = useApi('/feedback' + (eventId ? '?event_id=' + eventId : ''))
  const { run, result, busy } = useAction()
  return (
    <>
      {!canDelete && <h1 className="page">Отзывы</h1>}
      <Select label="Ивент" name="event" placeholder="Все ивенты" value={eventId} onChange={setEventId} options={(events.data || []).map(e => [String(e.id), e.title || 'Без названия'])} />
      <ServerResponse result={result} />
      <LoadGate state={state}>{d => (
        <>
          <Section>Отзывов: {d.count} · средняя оценка: {d.avg_rating ?? '—'}</Section>
          {!d.items.length && <Empty icon="★" title="Отзывов пока нет">Письмо с просьбой оценить уходит после ивента.</Empty>}
          {d.items.map(f => (
            <Row key={f.id} title={<>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)} · {f.first_name} {f.last_name}</>}
              meta={<>{f.event_title} · {fmtDateTime(f.updated_at)}{f.text && <><br />«{f.text}»</>}</>}
              side={canDelete && <Button size="sm" variant="danger" loading={busy === 'f' + f.id} onClick={async () => { if (await run('DELETE', `/feedback/${f.id}`, undefined, 'Отзыв удалён', 'f' + f.id)) state.reload() }}>Удалить</Button>} />
          ))}
        </>
      )}</LoadGate>
    </>
  )
}

// ===================== Лиды в CRM: GET /api/crm/leads + передать =====================
export function LiveCrm() {
  return <RoleGate who="staff" title="Лиды в CRM"><Crm /></RoleGate>
}
function Crm() {
  const state = useApi('/crm/leads')
  const { run, result, busy } = useAction()
  const act = async (path, message, key) => { if (await run('POST', path, {}, message, key)) state.reload() }
  return (
    <LoadGate title="Лиды в CRM" state={state}>{({ ready, sent }) => {
      const byEvent = Object.values(ready.reduce((acc, r) => ((acc[r.event_id] ||= { id: r.event_id, title: r.event_title, n: 0 }).n++, acc), {}))
      return (
        <>
          <h1 className="page">Лиды в CRM</h1>
          <p className="lead">Демо: так выглядит передача в Navigator CRM. Передаём только тех, кто пришёл.</p>
          <ServerResponse result={result} />
          <Section>Готовы к передаче ({ready.length})</Section>
          {!ready.length && <Empty icon="✓" title="Некого передавать">Нет пришедших, которых ещё не передали.</Empty>}
          {byEvent.map(e => <Button key={e.id} size="sm" variant="ghost" loading={busy === 'ev' + e.id} onClick={() => act(`/events/${e.id}/registrations/crm`, undefined, 'ev' + e.id)}>Передать всех ({e.n}) · {e.title}</Button>)}
          {ready.map(r => (
            <Row key={r.id} title={`${r.first_name} ${r.last_name}`} meta={<>{r.email}{r.phone && ' · ' + r.phone} · {r.event_title} · пришёл {fmtDateTime(r.checked_in_at)}</>}
              side={<Button size="sm" loading={busy === 'r' + r.id} onClick={() => act(`/registrations/${r.id}/crm`, `Передан в CRM: ${r.first_name} ${r.last_name}`, 'r' + r.id)}>В CRM</Button>} />
          ))}
          <Section>Уже в CRM ({sent.length})</Section>
          {sent.map(r => <Row key={r.id} title={`${r.first_name} ${r.last_name}`} meta={<>{r.email} · {r.event_title} · передан {fmtDateTime(r.crm_sent_at)}</>} />)}
          <DoneToast result={result} />
        </>
      )
    }}</LoadGate>
  )
}

// ===================== Чек-листы: GET/POST /api/checklists =====================
export function LiveChecklists() {
  return <RoleGate who="staff" title="Чек-листы"><Checklists /></RoleGate>
}
function Checklists() {
  const state = useApi('/checklists')
  const [title, setTitle] = useState('')
  const { run, result, busy, fields } = useAction()
  const create = async e => {
    e.preventDefault()
    const res = await run('POST', '/checklists', { title }, 'Чек-лист создан')
    if (res) { setTitle(''); go('s-checklist', res.data.id) }
  }
  return (
    <>
      <h1 className="page">Чек-листы</h1>
      <LoadGate state={state}>{lists => (
        <>
          {!lists.length && <Empty icon="☑" title="Чек-листов нет">Создай первый: например, «Выпускной».</Empty>}
          {lists.map(c => (
            <Row key={c.id} title={<button type="button" className="linklike" onClick={() => go('s-checklist', c.id)}>{c.title}</button>}
              meta={<>Готово {c.items_done} из {c.items_total}{c.description && ' · ' + c.description}</>}
              side={<div style={{ width: 120 }}><Progress value={c.items_done} max={c.items_total} /></div>} />
          ))}
        </>
      )}</LoadGate>
      <Section>Новый чек-лист</Section>
      <form onSubmit={create} noValidate>
        <TextInput label="Название" name="title" required value={title} onChange={setTitle} error={fields.title} />
        <Button type="submit" loading={!!busy}>Создать</Button>
      </form>
      <ServerResponse result={result} />
    </>
  )
}

// ===================== Чек-лист: пункты (C/R/U/D) =====================
export function LiveChecklist({ param }) {
  return <RoleGate who="staff" title="Чек-лист">{param ? <Checklist id={param} /> : <Empty title="Чек-лист не выбран" action={<Button onClick={() => go('s-checklists')}>К списку</Button>} />}</RoleGate>
}
function Checklist({ id }) {
  const state = useApi(`/checklists/${id}`)
  const [text, setText] = useState('')
  const [confirm, setConfirm] = useState(false)
  const { run, result, busy, fields } = useAction()
  const act = async (method, path, body, message, key) => { const r = await run(method, path, body, message, key); if (r) state.reload(); return r }
  return (
    <LoadGate title="Чек-лист" state={state}>{c => (
      <>
        <LinkButton onClick={() => go('s-checklists')}>← Чек-листы</LinkButton>
        <h1 className="page">{c.title}</h1>
        <Progress value={c.items.filter(i => i.done).length} max={c.items.length} />
        <ServerResponse result={result} />
        {c.items.map(i => (
          <Row key={i.id} title={<Checkbox label={i.text} checked={i.done} onChange={v => act('PATCH', `/checklists/items/${i.id}`, { done: v }, v ? 'Готово' : 'Снова в работе', 'i' + i.id)} />}
            side={<Button size="sm" variant="ghost" loading={busy === 'd' + i.id} onClick={() => act('DELETE', `/checklists/items/${i.id}`, undefined, 'Пункт удалён', 'd' + i.id)}>Удалить</Button>} />
        ))}
        {!c.items.length && <Empty icon="☑" title="Пунктов нет" />}
        <form onSubmit={async e => { e.preventDefault(); if (await act('POST', `/checklists/${id}/items`, { text }, 'Пункт добавлен', 'add')) setText('') }} noValidate>
          <TextInput label="Новый пункт" name="text" value={text} onChange={setText} error={fields.text} />
          <Button type="submit" variant="ghost" loading={busy === 'add'}>Добавить пункт</Button>
        </form>
        <Button variant="danger" onClick={() => setConfirm(true)}>Удалить чек-лист</Button>
        {confirm && (
          <Modal center title="Удалить чек-лист?">
            <p className="meta" style={{ marginBottom: 14 }}>Вместе с ним удалятся все пункты ({c.items.length}).</p>
            <Button variant="danger" onClick={async () => { setConfirm(false); if (await run('DELETE', `/checklists/${id}`, undefined, 'Чек-лист удалён')) go('s-checklists') }}>Удалить навсегда</Button>
            <LinkButton onClick={() => setConfirm(false)}>Отмена</LinkButton>
          </Modal>
        )}
        <DoneToast result={result} />
      </>
    )}</LoadGate>
  )
}
