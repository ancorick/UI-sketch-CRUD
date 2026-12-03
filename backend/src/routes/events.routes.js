// /api/events — ивенты: мероприятия, занятия, консультации (поле kind)
//
// Кто управляет ивентом:
//   - организатор (staff) и админ — любыми ивентами;
//   - преподаватель (teacher) — только СВОИМИ (events.created_by = его id).
//
// Статусы ивента (state machine):
//   draft ──publish──► pending ──approve (админ)──► published ──complete──► done
//     ▲                  └──reject (админ) → draft + review_note      └──cancel──► cancelled
//     └────────unpublish (только пока нет регистраций)──────────────────┘
//   Преподаватель публикует ТОЛЬКО через проверку админа.
//   Организатор — через проверку, если включено settings.require_event_approval (по умолчанию да).
//   Админ публикует сразу.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { insertQuery, intParam, transition, updateQuery } from '../lib/sql.js'
import { conflict, forbidden, notFound } from '../lib/http-errors.js'
import { audit, canManageEvent, getSettings, isAdmin, isMine, isTeacher, seesStudentEvents } from '../lib/helpers.js'
import { requireAdmin, requireCreator } from '../middleware/auth.js'
import { sendMail, sendTemplateToMany } from '../lib/mail.js'

// Действующие билеты ивента (кому писать); onlyCame — только пришедшие
async function ticketHolders(eventId, onlyCame = false) {
  const { rows } = await query(
    `SELECT * FROM registrations WHERE event_id = $1 AND status = 'active' ${onlyCame ? 'AND checked_in_at IS NOT NULL' : ''}`, [eventId])
  return rows
}

const router = Router()

// Все поля + счётчики. Наружу публике отдаём через toPublic() — без вместимости и статистики.
const FULL_FIELDS = `e.*,
  u.first_name || ' ' || u.last_name AS author_name, u.role AS author_role,
  (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status = 'active')          AS registered_count,
  (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.checked_in_at IS NOT NULL) AS checked_in_count`
const FROM = 'FROM events e LEFT JOIN users u ON u.id = e.created_by'

// Что видит ПУБЛИКА: статистику людям не показываем (принятое решение), только флаг is_full.
// is_mine — «это ваш ивент»: преподаватель и организатор видят свои ивенты прямо в ленте.
const PUBLIC_KEYS = ['id', 'kind', 'title', 'about', 'event_date', 'event_time', 'place', 'is_online', 'price', 'students_only',
  'tags', 'cover_url', 'ask_phone', 'ask_source', 'status', 'cancel_reason', 'author_name']
function toPublic(e, user) {
  const out = Object.fromEntries(PUBLIC_KEYS.map(k => [k, e[k]]))
  out.is_full = e.registered_count >= e.capacity
  out.is_mine = isMine(user, e)
  return out
}
// Для того, кто управляет ивентом — всё, плюс флаги
const toManaged = (e, user) => ({ ...e, is_full: e.registered_count >= e.capacity, is_mine: isMine(user, e), can_manage: true })

async function countRegistrations(eventId) {
  const { rows } = await query('SELECT count(*)::int AS n FROM registrations WHERE event_id = $1', [eventId])
  return rows[0].n
}

// Загрузить ивент и проверить, что текущий пользователь может им управлять
async function loadManaged(req) {
  const id = intParam(req.params.id)
  const { rows } = await query(`SELECT ${FULL_FIELDS} ${FROM} WHERE e.id = $1`, [id])
  const event = rows[0]
  if (!event) throw notFound('Ивент не найден')
  if (!canManageEvent(req.user, event)) throw forbidden('Это не ваш ивент: править его может автор, организатор или админ')
  return event
}

// ===================== R — чтение =====================

// GET /api/events?q=дизайн&price=free&format=online&tag=IT&audience=students&kind=lesson&mine=true
// Публичный список (лента ивентов): только опубликованные. У каждого — флаг is_mine.
router.get('/', async (req, res) => {
  const f = validate(req.query, fields.eventSearch, { partial: true })
  const where = [`e.status = 'published'`]
  const params = []

  if (!seesStudentEvents(req.user)) where.push('e.students_only = false')
  else if (f.audience === 'students') where.push('e.students_only = true')
  else if (f.audience === 'open') where.push('e.students_only = false')

  for (const word of (f.q || '').split(/\s+/).filter(Boolean)) {
    params.push(`%${word}%`)
    const p = `$${params.length}`
    where.push(`(e.title ILIKE ${p} OR e.about ILIKE ${p} OR e.place ILIKE ${p} OR array_to_string(e.tags, ' ') ILIKE ${p})`)
  }
  if (f.price === 'free') where.push('e.price = 0')
  if (f.price === 'paid') where.push('e.price > 0')
  if (f.format === 'online') where.push('e.is_online = true')
  if (f.format === 'offline') where.push('e.is_online = false')
  if (f.tag) { params.push(f.tag); where.push(`$${params.length} = ANY(e.tags)`) }
  if (f.kind) { params.push(f.kind); where.push(`e.kind = $${params.length}`) }
  if (f.mine && req.user) { params.push(req.user.id); where.push(`e.created_by = $${params.length}`) }

  const { rows } = await query(
    `SELECT ${FULL_FIELDS} ${FROM} WHERE ${where.join(' AND ')} ORDER BY e.event_date, e.event_time`,
    params,
  )
  res.json(rows.map(e => toPublic(e, req.user)))
})

// GET /api/events/tags — популярные теги для чипов в поиске
router.get('/tags', async (req, res) => {
  const { rows } = await query(
    `SELECT tag, count(*)::int AS events
     FROM events e, unnest(e.tags) AS tag
     WHERE e.status = 'published' ${seesStudentEvents(req.user) ? '' : 'AND e.students_only = false'}
     GROUP BY tag ORDER BY events DESC, tag LIMIT 12`,
  )
  res.json(rows)
})

// GET /api/events/manage?status=draft&mine=true — кабинет «Мои ивенты» / панель организатора.
// Преподаватель всегда видит только свои. Организатор и админ — все (или только свои с mine=true).
router.get('/manage', requireCreator, async (req, res) => {
  const f = validate(req.query, {
    status: { type: 'enum', values: ['draft', 'pending', 'published', 'cancelled', 'done'] },
    mine: { type: 'bool' },
  }, { partial: true })
  const onlyMine = isTeacher(req.user) || f.mine
  const { rows } = await query(
    `SELECT ${FULL_FIELDS} ${FROM}
     WHERE ($1::event_status IS NULL OR e.status = $1) AND ($2::int IS NULL OR e.created_by = $2)
     ORDER BY e.event_date DESC NULLS FIRST, e.id DESC`,
    [f.status ?? null, onlyMine ? req.user.id : null],
  )
  res.json(rows.map(e => toManaged(e, req.user)))
})

// GET /api/events/:id — страница ивента
router.get('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const { rows } = await query(`SELECT ${FULL_FIELDS} ${FROM} WHERE e.id = $1`, [id])
  const event = rows[0]
  if (!event) throw notFound('Ивент не найден')

  let out
  if (canManageEvent(req.user, event)) {
    out = toManaged(event, req.user) // автор видит и свой черновик, и комментарий модератора
  } else {
    // Черновик для чужих «не существует»: 404, а не 403 — не раскрываем, что он есть.
    if (['draft', 'pending'].includes(event.status)) throw notFound('Ивент не найден')
    if (event.students_only && !seesStudentEvents(req.user)) throw forbidden('Этот ивент только для студентов')
    out = toPublic(event, req.user)
  }

  // Если человек вошёл — подскажем, записан ли он («Ты записан · открыть билет»)
  out.my_registration = null
  if (req.user) {
    const mine = await query(
      'SELECT code, status FROM registrations WHERE event_id = $1 AND (user_id = $2 OR email = $3)',
      [id, req.user.id, req.user.email],
    )
    out.my_registration = mine.rows[0] ?? null
  }
  res.json(out)
})

// GET /api/events/:id/stats — статистика (автор, организатор, админ; гостям её не показываем)
router.get('/:id/stats', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  const { rows } = await query(
    `SELECT e.capacity,
       count(r.id) FILTER (WHERE r.status = 'active')::int           AS registered,
       count(r.id) FILTER (WHERE r.checked_in_at IS NOT NULL)::int   AS checked_in,
       count(r.id) FILTER (WHERE r.status = 'cancelled')::int        AS cancelled,
       count(r.id) FILTER (WHERE r.crm_sent_at IS NOT NULL)::int     AS sent_to_crm,
       count(f.id)::int                                              AS feedback_count,
       round(avg(f.rating), 1)::float                                AS feedback_avg
     FROM events e
     LEFT JOIN registrations r ON r.event_id = e.id
     LEFT JOIN feedback f ON f.registration_id = r.id
     WHERE e.id = $1
     GROUP BY e.id`,
    [event.id],
  )
  const s = rows[0]
  s.attendance_pct = s.registered ? Math.round((s.checked_in * 100) / s.registered) : 0
  res.json(s)
})

// ===================== C — создание =====================

// POST /api/events — новый ивент всегда создаётся черновиком. Автор = тот, кто создал.
router.post('/', requireCreator, async (req, res) => {
  const data = validate(req.body, fields.event)
  if (data.capacity === undefined) data.capacity = (await getSettings()).default_capacity
  if (isTeacher(req.user) && !data.kind) data.kind = 'lesson' // у преподавателя по умолчанию «занятие»
  data.created_by = req.user.id
  const { rows } = await query(insertQuery('events', data))
  await audit(req.user.id, 'event.create', 'event', rows[0].id, { title: rows[0].title, kind: rows[0].kind })
  res.status(201).json(toManaged(rows[0], req.user))
})

// POST /api/events/:id/duplicate — копия как черновик (автор копии — тот, кто копирует)
router.post('/:id/duplicate', requireCreator, async (req, res) => {
  const source = await loadManaged(req)
  const { rows } = await query(
    `INSERT INTO events (kind, title, about, event_date, event_time, place, is_online, price, capacity,
                         students_only, tags, cover_url, ask_phone, ask_source, status, created_by)
     SELECT kind, title || ' (копия)', about, event_date, event_time, place, is_online, price, capacity,
            students_only, tags, cover_url, ask_phone, ask_source, 'draft', $2
     FROM events WHERE id = $1
     RETURNING *`,
    [source.id, req.user.id],
  )
  await audit(req.user.id, 'event.duplicate', 'event', rows[0].id, { from: source.id })
  res.status(201).json(toManaged(rows[0], req.user))
})

// ===================== U — изменение =====================

// PATCH /api/events/:id — правка полей. Отменённый ивент не правим.
// Если преподаватель правит уже опубликованный ивент — он снова уходит на проверку админу.
router.patch('/:id', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  if (event.status === 'cancelled') throw conflict('Отменённый ивент нельзя редактировать')
  const data = validate(req.body, fields.event, { partial: true })
  if (isTeacher(req.user) && event.status === 'published') Object.assign(data, { status: 'pending', review_note: null })
  const { rows } = await query(updateQuery('events', event.id, data))
  await audit(req.user.id, 'event.update', 'event', event.id, { fields: Object.keys(data) })
  res.json(toManaged(rows[0], req.user))
})

// POST /api/events/:id/publish — «Опубликовать» / «Отправить на проверку админу»
router.post('/:id/publish', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  const settings = await getSettings()
  const needsReview = !isAdmin(req.user) && (isTeacher(req.user) || settings.require_event_approval)
  const set = needsReview
    ? { status: 'pending', review_note: null }
    : { status: 'published', review_note: null, published_at: new Date() }
  // Если не хватает названия/даты/места — сработает CHECK events_ready_check в базе → 400
  const updated = await transition('events', event.id, ['draft'], set, { error: 'Отправить можно только черновик' })
  await audit(req.user.id, needsReview ? 'event.submit' : 'event.publish', 'event', event.id)
  res.json({ ...toManaged(updated, req.user), message: needsReview ? 'Отправлено на проверку админу' : 'Опубликовано' })
})

// POST /api/events/:id/withdraw — автор забирает ивент с проверки обратно в черновик
router.post('/:id/withdraw', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  const updated = await transition('events', event.id, ['pending'], { status: 'draft' },
    { error: 'Забрать с проверки можно только ивент на проверке' })
  await audit(req.user.id, 'event.withdraw', 'event', event.id)
  res.json(toManaged(updated, req.user))
})

// POST /api/events/:id/approve — админ одобряет ивент с проверки
router.post('/:id/approve', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const event = await transition('events', id, ['pending'],
    { status: 'published', approved_by: req.user.id, published_at: new Date() },
    { error: 'Одобрить можно только ивент на проверке' })
  await audit(req.user.id, 'event.approve', 'event', id)
  res.json(event)
})

// POST /api/events/:id/reject { reason } — вернуть автору в черновик с комментарием
router.post('/:id/reject', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const { reason } = validate(req.body, fields.reason)
  const event = await transition('events', id, ['pending'],
    { status: 'draft', review_note: reason || 'Отклонено модератором' },
    { error: 'Отклонить можно только ивент на проверке' })
  await audit(req.user.id, 'event.reject', 'event', id, { reason })
  res.json(event)
})

// POST /api/events/:id/unpublish — скрыть (вернуть в черновик), только пока никто не записался
router.post('/:id/unpublish', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  if (await countRegistrations(event.id)) throw conflict('На ивент уже есть регистрации — используйте «Отменить ивент»')
  const updated = await transition('events', event.id, ['published', 'pending'], { status: 'draft' },
    { error: 'Скрыть можно только опубликованный ивент' })
  await audit(req.user.id, 'event.unpublish', 'event', event.id)
  res.json(toManaged(updated, req.user))
})

// POST /api/events/:id/cancel { reason } — отменить. Билеты остаются с пометкой «ивент отменён».
router.post('/:id/cancel', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  const { reason } = validate(req.body, fields.reason)
  const updated = await transition('events', event.id, ['published', 'pending'],
    { status: 'cancelled', cancel_reason: reason || null },
    { error: 'Отменить можно только опубликованный ивент' })
  // Письмо об отмене всем владельцам билетов (в демо-почту)
  const holders = await ticketHolders(event.id)
  for (const r of holders) {
    await sendMail({
      to: r.email, kind: 'cancel', subject: `Ивент отменён — ${event.title}`,
      body: `Привет, ${r.first_name}! К сожалению, «${event.title}» отменён.${reason ? '\nПричина: ' + reason : ''}\nБилет ${r.code} больше не действует.`,
    })
  }
  await audit(req.user.id, 'event.cancel', 'event', event.id, { reason, mailed: holders.length })
  res.json({ ...toManaged(updated, req.user), mailed: holders.length, message: `Ивент отменён. Писем отправлено: ${holders.length}` })
})

// POST /api/events/:id/complete — отметить ивент прошедшим
router.post('/:id/complete', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  const updated = await transition('events', event.id, ['published'], { status: 'done' },
    { error: 'Завершить можно только опубликованный ивент' })
  // Письмо «после ивента» (шаблон after) — только тем, кто пришёл. В нём ссылка на отзыв.
  const mailed = await sendTemplateToMany('after', await ticketHolders(event.id, true), event)
  await audit(req.user.id, 'event.complete', 'event', event.id, { mailed })
  res.json({ ...toManaged(updated, req.user), mailed, message: `Ивент завершён. Писем «после ивента»: ${mailed}` })
})

// POST /api/events/:id/remind — разослать напоминание (шаблон remind) всем, у кого действующий билет.
// В настоящем продукте это делал бы планировщик за сутки до ивента; пока — кнопка.
router.post('/:id/remind', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  if (event.status !== 'published') throw conflict('Напоминать можно только об опубликованном ивенте')
  const mailed = await sendTemplateToMany('remind', await ticketHolders(event.id), event)
  await audit(req.user.id, 'event.remind', 'event', event.id, { mailed })
  res.json({ mailed, message: mailed ? `Напоминание отправлено: ${mailed}` : 'Некому напоминать: билетов нет' })
})

// ===================== D — удаление =====================

// DELETE /api/events/:id — только если НИКТО не регистрировался. Иначе — отмена (принятое решение).
router.delete('/:id', requireCreator, async (req, res) => {
  const event = await loadManaged(req)
  if (await countRegistrations(event.id)) throw conflict('На ивент есть регистрации — удалить нельзя, только отменить')
  await query('DELETE FROM events WHERE id = $1', [event.id])
  await audit(req.user.id, 'event.delete', 'event', event.id, { title: event.title })
  res.status(204).end()
})

export default router
