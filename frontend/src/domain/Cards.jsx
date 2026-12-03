// Карточки предметной области Event Hub: ивент, пост, билет, письмо.
import { go } from '../nav'
import { fmtDate, money, LABELS, templates } from '../mock'
import { Badge, Button, Card, Chip, KeyValue, Qr, StatusBadge } from '../ui'

// Публичная карточка ивента (главная, поиск). Без статистики — только то, что нужно гостю.
// mine = это мой ивент (флаг is_mine из API): видна пометка, и клик ведёт в редактирование, а не на публичную страницу.
export const EventCard = ({ event: e, mine }) => (
  <Card image="картинка ивента" onClick={() => (mine ? go('event', 'mine') : go('event'))}
    imageBadges={<>
      {mine && <Badge tone="good">★ Мой ивент</Badge>}
      {e.students_only ? <Badge>Только студентам</Badge> : !mine && 'картинка ивента'}
      <span className="card-arrow" aria-hidden>↗</span>
    </>}>
    {e.kind && e.kind !== 'event' && <Badge dark>{LABELS.event_kind[e.kind]}</Badge>}
    <h3>{e.title}</h3>
    <div className="meta">{fmtDate(e.event_date, e.event_time)} · {e.place}</div>
    {e.kind !== 'event' && e.author_name && <div className="meta">Ведёт: {e.author_name}</div>}
    <span className="price">{money(e.price)}</span>
    {e.is_full && <span className="price" style={{ marginLeft: 6, borderStyle: 'dashed' }}>Мест нет</span>}
    {mine && <div className="hint" style={{ margin: '8px 0 0' }}>Ваш ивент · нажмите, чтобы открыть и редактировать</div>}
  </Card>
)

// Карточка ивента для автора / организатора / админа: статус, счётчики, действия по статусу.
// mine — ивент мой (показываем пометку). teacher — урезанный набор действий преподавателя.
export function StaffEventCard({ event: e, admin, mine, teacher }) {
  const hasRegs = e.registered_count > 0
  const approval = !admin // админ публикует сразу, остальные — через проверку
  return (
    <Card>
      <StatusBadge kind="event_status" value={e.status} />
      {e.kind && e.kind !== 'event' && <Badge dark>{LABELS.event_kind[e.kind]}</Badge>}
      {mine && <Badge tone="good">★ Мой</Badge>}
      <Badge>{e.students_only ? 'Для студентов' : 'Открытый'}</Badge>
      <h3>{e.title || 'Без названия'}</h3>
      <div className="meta">{fmtDate(e.event_date, e.event_time)}{e.place && ' · ' + e.place}</div>
      {!mine && e.author_name && <div className="meta">Автор: {e.author_name}</div>}
      <div className="meta" style={{ marginTop: 4 }}>
        Записались: <b>{e.registered_count} / {e.capacity}</b> · Пришли: <b>{e.checked_in_count}</b>
      </div>
      {e.status === 'pending' && <div className="meta" style={{ marginTop: 4 }}>Ждёт одобрения админа</div>}
      {e.review_note && e.status === 'draft' && <div className="meta" style={{ marginTop: 4 }}>↩ Вернули на доработку: {e.review_note}</div>}
      <div className="acts">
        <Button size="sm" variant="ghost" onClick={() => go('s-attendees')}>Участники</Button>
        {e.status !== 'cancelled' && <Button size="sm" onClick={() => (teacher ? go('t-event-form', 'teacher-edit') : go('s-event-form', 'edit'))}>Править</Button>}
        {e.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => teacher && go('t-events', 'submitted')}>{approval ? 'Отправить на проверку' : 'Опубликовать'}</Button>}
        {e.status === 'pending' && !admin && <Button size="sm" variant="ghost">Забрать с проверки</Button>}
        {e.status === 'published' && !hasRegs && <Button size="sm" variant="ghost">Скрыть</Button>}
        {e.status === 'published' && hasRegs && <Button size="sm" variant="danger">Отменить</Button>}
        {admin && e.status === 'pending' && <><Button size="sm">Одобрить</Button><Button size="sm" variant="ghost">Отклонить</Button></>}
        {!teacher && <Button size="sm" variant="ghost">Копия</Button>}
        {!hasRegs && <Button size="sm" variant="danger">Удалить</Button>}
        {e.status !== 'draft' && <Button size="sm" variant="ghost" onClick={() => go('s-event-stats')}>Статистика</Button>}
      </div>
    </Card>
  )
}

// Пост в ленте
export function PostCard({ post: p, canLike = true }) {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div><div style={{ fontWeight: 800 }}>{p.author_name}</div><div className="meta">{p.author_title} · 2 ч назад</div></div>
        <Badge dark>{LABELS.post_type[p.type]}</Badge>
      </div>
      {(p.pinned || p.students_only) && (
        <div style={{ marginTop: 6 }}>{p.pinned && <Badge>Закреплено</Badge>}{p.students_only && <Badge>Только студентам</Badge>}</div>
      )}
      <p className="post-text">{p.text}</p>
      {p.event_id && <Button size="sm" variant="ghost" onClick={() => go('event')}>Открыть ивент: {p.event_title}</Button>}
      <div className="acts">
        <Chip on={p.liked_by_me} onClick={canLike ? () => {} : () => go('login')}>{p.liked_by_me ? '♥' : '♡'} {p.likes}</Chip>
        {!canLike && <span className="meta">Лайкать можно с аккаунтом</span>}
      </div>
    </Card>
  )
}

// Билет в списке «Мои билеты»
export function TicketCard({ ticket: t }) {
  const cancelled = t.event_status === 'cancelled'
  const past = t.event_status === 'done'
  return (
    <Card onClick={() => go('ticket', cancelled ? 'cancelled' : past ? 'used' : 'active')}>
      {cancelled && <Badge dash>Ивент отменён</Badge>}
      {past && <Badge>Прошёл</Badge>}
      <h3>{t.title}</h3>
      <div className="meta">{fmtDate(t.event_date, t.event_time)} · {t.place}</div>
      <span className="price">{cancelled ? 'Подробности' : past ? (t.checked_in_at ? 'Ты был(а) на ивенте' : 'Ивент прошёл') : 'Открыть билет'}</span>
    </Card>
  )
}

// Письмо-билет: ТОЛЬКО QR, имя, время и адрес (принятое решение)
export function TicketMail({ ticket, event, cancelled, used }) {
  const tpl = templates[0]
  return (
    <div className="mail">
      <div className="hd">От: Event Hub<br /><b className="subj">Тема: {tpl.subject.replace('{event}', event.title)}</b></div>
      {cancelled && <div className="note"><b>Ивент отменён.</b> {event.cancel_reason || 'Подробности придут письмом.'}</div>}
      {used && <div className="note">Билет уже использован на входе.</div>}
      <p style={{ fontSize: 14, marginBottom: 6 }}>{tpl.body.replace('{name}', ticket.first_name)}</p>
      <div style={{ opacity: cancelled ? 0.35 : 1 }}><Qr seed={ticket.code} /></div>
      <div className="meta mono" style={{ textAlign: 'center', marginBottom: 8 }}>{ticket.code}</div>
      <KeyValue k="Имя">{ticket.first_name} {ticket.last_name}</KeyValue>
      <KeyValue k="Время">{fmtDate(event.event_date, event.event_time)}</KeyValue>
      <KeyValue k="Адрес">{event.place}</KeyValue>
    </div>
  )
}

// Предпросмотр письма с подстановкой переменных {name} {event} {date} {place}
export function EmailPreview({ template, event }) {
  const fill = s => s.replace(/\{event\}/g, event.title).replace(/\{name\}/g, 'Анна')
    .replace(/\{date\}/g, fmtDate(event.event_date, event.event_time)).replace(/\{place\}/g, event.place)
  return (
    <div className="prev">
      <b>{fill(template.subject)}</b>
      {'\n\n' + fill(template.body)}
      {template.key === 'confirm' && `\n\n[ QR ]\n${fmtDate(event.event_date, event.event_time)}\n${event.place}`}
    </div>
  )
}
