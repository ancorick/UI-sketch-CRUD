// Регистрации = билеты. Подключён в app.js на '/api', поэтому пути здесь полные:
//   /api/events/:eventId/registrations   — записаться / список участников
//   /api/registrations/...                — один билет
//   /api/check-in/scan                    — сканер на входе
//   /api/crm/leads                        — лиды для Navigator CRM
//
// Права указаны на КАЖДОМ маршруте (а не router.use), потому что роутер висит на общем '/api'.
//
// Принятые решения:
// - У пользователя НЕТ кнопки «не смогу прийти» → своего маршрута отмены билета у него нет.
// - Пользователь видит только QR, время и адрес. Никакой статистики.
import { Router } from 'express'
import { query, tx } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { insertQuery, intParam, transition, updateQuery } from '../lib/sql.js'
import { badRequest, conflict, forbidden, notFound, unauthorized } from '../lib/http-errors.js'
import { audit, canManageEvent, getSettings, roleByEmail, seesStudentEvents } from '../lib/helpers.js'
import { requireAdmin, requireCreator, requireStaff } from '../middleware/auth.js'
import { sendTicketMail } from '../lib/mail.js'

const router = Router()

// Преподаватель видит участников и отмечает вход только на СВОИХ ивентах.
// Организатор и админ — на любых.
async function assertManagesEvent(req, eventId) {
  const { rows } = await query('SELECT id, created_by FROM events WHERE id = $1', [eventId])
  if (!rows[0]) throw notFound('Ивент не найден')
  if (!canManageEvent(req.user, rows[0])) throw forbidden('Это не ваш ивент')
}
async function assertManagesRegistration(req, registrationId) {
  const { rows } = await query(
    'SELECT e.id, e.created_by FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = $1', [registrationId])
  if (!rows[0]) throw notFound('Билет не найден')
  if (!canManageEvent(req.user, rows[0])) throw forbidden('Это не ваш ивент')
}

// Что показываем владельцу билета
const ticketView = (r, e) => ({
  code: r.code,
  first_name: r.first_name,
  last_name: r.last_name,
  email: r.email,
  status: r.status,
  checked_in_at: r.checked_in_at,
  event: { id: e.id, title: e.title, event_date: e.event_date, event_time: e.event_time, place: e.place, status: e.status },
})

// ===================== C — записаться на ивент =====================

// POST /api/events/:eventId/registrations
// Можно без аккаунта (если разрешено в настройках). Всё в транзакции с блокировкой строки ивента (FOR UPDATE),
// чтобы два человека не заняли последнее место одновременно.
router.post('/events/:eventId/registrations', async (req, res) => {
  const eventId = intParam(req.params.eventId)
  const user = req.user
  const settings = await getSettings()
  if (!user && !settings.guest_registration_enabled) {
    throw unauthorized('Сейчас записаться можно только с аккаунтом')
  }

  const data = validate(req.body, fields.registration)
  if (user) data.email = user.email // вошедший записывается только на свою почту

  const result = await tx(async db => {
    const { rows: [event] } = await db.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId])
    if (!event || ['draft', 'pending'].includes(event.status)) throw notFound('Ивент не найден')
    if (event.status !== 'published') throw conflict('Регистрация на этот ивент закрыта')

    // Закрытый ивент: пускаем студентов, staff, admin — и гостя, если его почта на студенческом домене
    const isStudentEmail = roleByEmail(data.email, settings.student_domains) === 'student'
    if (event.students_only && !seesStudentEvents(user) && !isStudentEmail) {
      throw forbidden('Этот ивент только для студентов')
    }
    if (event.ask_phone && !data.phone) throw badRequest('Проверьте поля формы', { phone: 'Укажите телефон' })

    const { rows: [existing] } = await db.query(
      'SELECT * FROM registrations WHERE event_id = $1 AND email = $2', [eventId, data.email])
    if (existing) return { created: false, registration: existing, event }

    const { rows: [{ taken }] } = await db.query(
      `SELECT count(*)::int AS taken FROM registrations WHERE event_id = $1 AND status = 'active'`, [eventId])
    if (taken >= event.capacity) throw conflict('Все места заняты')

    // Если у этой почты есть аккаунт — привязываем билет к нему
    const owner = user ?? (await db.query('SELECT id FROM users WHERE email = $1', [data.email])).rows[0]
    const row = {
      event_id: eventId,
      user_id: owner?.id ?? null,
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      phone: event.ask_phone ? data.phone : null,     // берём только поля, которые ивент реально спрашивает
      source: event.ask_source ? data.source ?? null : null,
    }
    const { rows: [registration] } = await db.query(insertQuery('registrations', row))
    return { created: true, registration, event }
  })

  const { created, registration, event } = result
  if (created) await audit(user?.id, 'registration.create', 'registration', registration.id, { event_id: eventId })
  // Письмо-билет (шаблон confirm): QR + время + адрес. Если почта уже записана — то же письмо ещё раз.
  await sendTicketMail(registration, event, { again: !created })

  // Уже записан: код билета НЕ показываем — иначе любой, кто знает чужую почту, получит чужой QR.
  // Билет «отправляется на почту ещё раз». Вошедшему владельцу показываем.
  const isOwner = created || (user && registration.email === user.email)
  res.status(created ? 201 : 200).json({
    created,
    message: created
      ? `QR-код отправлен на ${registration.email}`
      : `Эта почта уже записана. Билет отправлен на ${registration.email} ещё раз`,
    ticket: isOwner ? ticketView(registration, event) : null,
  })
})

// ===================== R — чтение =====================

// GET /api/registrations/lookup?code=EH-TEST0001&email=anna@student.am — гость открывает свой билет
router.get('/registrations/lookup', async (req, res) => {
  const { code, email } = validate(req.query, { ...fields.ticketLookup, email: { type: 'email', required: true } })
  const { rows } = await query(
    `SELECT r.*, e.id AS e_id, e.title, e.event_date, e.event_time, e.place, e.status AS e_status
     FROM registrations r JOIN events e ON e.id = r.event_id
     WHERE r.code = $1 AND r.email = $2`,
    [code.toUpperCase(), email],
  )
  const r = rows[0]
  if (!r) throw notFound('Билет не найден. Проверьте код и почту')
  res.json(ticketView(r, { id: r.e_id, title: r.title, event_date: r.event_date, event_time: r.event_time, place: r.place, status: r.e_status }))
})

// GET /api/events/:eventId/registrations?q=анна — список участников (автор ивента, организатор, админ)
router.get('/events/:eventId/registrations', requireCreator, async (req, res) => {
  const eventId = intParam(req.params.eventId)
  await assertManagesEvent(req, eventId)
  const { q } = validate(req.query, { q: { type: 'string', max: 100 } }, { partial: true })
  const params = [eventId]
  let search = ''
  if (q) {
    params.push(`%${q}%`)
    search = `AND (r.first_name || ' ' || r.last_name || ' ' || r.email) ILIKE $2`
  }
  const { rows } = await query(
    `SELECT r.*, (r.user_id IS NOT NULL) AS has_account
     FROM registrations r WHERE r.event_id = $1 ${search}
     ORDER BY r.last_name, r.first_name`,
    params,
  )
  res.json(rows)
})

// GET /api/crm/leads — кто пришёл и ещё не передан в CRM, и кто уже передан
router.get('/crm/leads', requireStaff, async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.first_name, r.last_name, r.email, r.phone, r.checked_in_at, r.crm_sent_at,
            e.id AS event_id, e.title AS event_title
     FROM registrations r JOIN events e ON e.id = r.event_id
     WHERE r.checked_in_at IS NOT NULL
     ORDER BY r.crm_sent_at NULLS FIRST, r.checked_in_at DESC`,
  )
  res.json({ ready: rows.filter(r => !r.crm_sent_at), sent: rows.filter(r => r.crm_sent_at) })
})

// ===================== U — изменение =====================

// PATCH /api/registrations/:id — организатор исправляет опечатку в имени/телефоне
router.patch('/registrations/:id', requireStaff, async (req, res) => {
  const id = intParam(req.params.id)
  const data = validate(req.body, fields.registrationEdit, { partial: true })
  const { rows } = await query(updateQuery('registrations', id, data))
  if (!rows[0]) throw notFound('Билет не найден')
  await audit(req.user.id, 'registration.update', 'registration', id, { fields: Object.keys(data) })
  res.json(rows[0])
})

// POST /api/registrations/:id/check-in — отметить «пришёл» (кнопка «Отметить» в списке участников)
router.post('/registrations/:id/check-in', requireCreator, async (req, res) => {
  const id = intParam(req.params.id)
  await assertManagesRegistration(req, id)
  const { rows } = await query(
    `UPDATE registrations SET checked_in_at = now(), checked_in_by = $2
     WHERE id = $1 AND status = 'active' AND checked_in_at IS NULL RETURNING *`,
    [id, req.user.id],
  )
  if (!rows[0]) throw conflict('Нельзя отметить: билета нет, он отменён или уже отмечен')
  res.json(rows[0])
})

// DELETE /api/registrations/:id/check-in — снять отметку (кнопка «Снять»)
router.delete('/registrations/:id/check-in', requireCreator, async (req, res) => {
  const id = intParam(req.params.id)
  await assertManagesRegistration(req, id)
  const { rows } = await query(
    'UPDATE registrations SET checked_in_at = NULL, checked_in_by = NULL WHERE id = $1 RETURNING *', [id])
  if (!rows[0]) throw notFound('Билет не найден')
  res.json(rows[0])
})

// POST /api/check-in/scan { code, event_id } — экран человека у двери.
// Отвечаем только именем и «пускаем»/причиной отказа.
router.post('/check-in/scan', requireCreator, async (req, res) => {
  const { code, event_id } = validate(req.body, {
    code: { type: 'string', required: true, max: 20 },
    event_id: { type: 'int', required: true, min: 1 },
  })
  await assertManagesEvent(req, event_id)
  const { rows: [r] } = await query(
    `SELECT r.*, e.title AS event_title FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.code = $1`,
    [code.toUpperCase()],
  )
  if (!r) throw notFound('Билет не найден')
  if (r.event_id !== event_id) throw conflict(`Билет на другой ивент: «${r.event_title}»`)
  if (r.status === 'cancelled') throw conflict('Билет аннулирован')
  if (r.checked_in_at) throw conflict(`Билет уже использован (${r.first_name} ${r.last_name})`)

  await query('UPDATE registrations SET checked_in_at = now(), checked_in_by = $2 WHERE id = $1', [r.id, req.user.id])
  res.json({ ok: true, name: `${r.first_name} ${r.last_name}`, message: 'Пускаем' })
})

// POST /api/registrations/:id/crm — передать одного пришедшего в CRM
router.post('/registrations/:id/crm', requireStaff, async (req, res) => {
  const id = intParam(req.params.id)
  const { rows } = await query(
    `UPDATE registrations SET crm_sent_at = now()
     WHERE id = $1 AND checked_in_at IS NOT NULL AND crm_sent_at IS NULL RETURNING *`, [id])
  if (!rows[0]) throw conflict('В CRM передаём только пришедших и ещё не переданных')
  // Здесь был бы настоящий запрос в Navigator CRM.
  await audit(req.user.id, 'registration.crm', 'registration', id)
  res.json(rows[0])
})

// POST /api/events/:eventId/registrations/crm — передать в CRM всех пришедших на ивент
router.post('/events/:eventId/registrations/crm', requireStaff, async (req, res) => {
  const eventId = intParam(req.params.eventId)
  const { rowCount } = await query(
    `UPDATE registrations SET crm_sent_at = now()
     WHERE event_id = $1 AND checked_in_at IS NOT NULL AND crm_sent_at IS NULL`, [eventId])
  await audit(req.user.id, 'registration.crm_bulk', 'event', eventId, { count: rowCount })
  res.json({ sent: rowCount, message: rowCount ? `Передано в CRM: ${rowCount}` : 'Некого передавать' })
})

// POST /api/registrations/:id/cancel — аннулировать билет (только админ, например спам-регистрация)
router.post('/registrations/:id/cancel', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const reg = await transition('registrations', id, ['active'], { status: 'cancelled' },
    { error: 'Аннулировать можно только действующий билет' })
  await audit(req.user.id, 'registration.cancel', 'registration', id)
  res.json(reg)
})

// ===================== D — удаление =====================

// DELETE /api/registrations/:id — удалить строку навсегда (только админ). Отзыв по билету удалится каскадом.
router.delete('/registrations/:id', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const { rowCount } = await query('DELETE FROM registrations WHERE id = $1', [id])
  if (!rowCount) throw notFound('Билет не найден')
  await audit(req.user.id, 'registration.delete', 'registration', id)
  res.status(204).end()
})

export default router
