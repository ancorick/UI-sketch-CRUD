// /api/feedback — отзывы после ивента
//
// Принятые решения:
// - Отзыв можно редактировать без лимита по времени.
// - Видят отзывы только организатор и админ. Удаляет только админ.
// - Открытый вопрос: может ли гость удалить свой отзыв? Пока НЕТ (маршрута нет нарочно).
//
// Кто автор? Отзыв привязан к билету. Доказать, что билет твой, можно двумя способами:
//   1) войти в аккаунт, к которому привязан билет;
//   2) без аккаунта: прислать код билета + почту (ссылка из письма «после ивента»).
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { intParam, updateQuery } from '../lib/sql.js'
import { conflict, notFound } from '../lib/http-errors.js'
import { audit } from '../lib/helpers.js'
import { requireAdmin, requireStaff } from '../middleware/auth.js'

const router = Router()

async function findOwnTicket(req, code, email) {
  const { rows: [r] } = await query(
    `SELECT r.*, e.status AS event_status FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.code = $1`,
    [code.toUpperCase()],
  )
  const mine = r && (
    (req.user && (r.user_id === req.user.id || r.email === req.user.email)) ||
    (email && r.email === email)
  )
  if (!mine) throw notFound('Билет не найден') // не подсказываем, что такой код существует
  return r
}

// ===================== C =====================

// POST /api/feedback { code, email?, rating, text }
router.post('/', async (req, res) => {
  const { code, email } = validate(req.body, fields.ticketLookup)
  const data = validate(req.body, fields.feedback)
  const ticket = await findOwnTicket(req, code, email)
  if (!ticket.checked_in_at && ticket.event_status !== 'done') throw conflict('Отзыв можно оставить после ивента')

  const { rows } = await query(
    'INSERT INTO feedback (registration_id, rating, text) VALUES ($1, $2, $3) RETURNING *',
    [ticket.id, data.rating, data.text ?? ''],
  )
  await audit(req.user?.id, 'feedback.create', 'feedback', rows[0].id, { event_id: ticket.event_id })
  res.status(201).json(rows[0])
})

// ===================== R =====================

// GET /api/feedback/by-ticket?code=...&email=... — свой отзыв (чтобы открыть форму редактирования)
router.get('/by-ticket', async (req, res) => {
  const { code, email } = validate(req.query, fields.ticketLookup)
  const ticket = await findOwnTicket(req, code, email)
  const { rows } = await query('SELECT * FROM feedback WHERE registration_id = $1', [ticket.id])
  if (!rows[0]) throw notFound('Отзыва по этому билету ещё нет')
  res.json(rows[0])
})

// GET /api/feedback?event_id=6 — все отзывы (организатор/админ) + средняя оценка
router.get('/', requireStaff, async (req, res) => {
  const { event_id } = validate(req.query, { event_id: { type: 'int', min: 1 } }, { partial: true })
  const { rows } = await query(
    `SELECT f.*, r.first_name, r.last_name, r.email, e.id AS event_id, e.title AS event_title
     FROM feedback f
     JOIN registrations r ON r.id = f.registration_id
     JOIN events e ON e.id = r.event_id
     WHERE ($1::int IS NULL OR e.id = $1)
     ORDER BY f.created_at DESC`,
    [event_id ?? null],
  )
  const avg = rows.length ? Math.round((rows.reduce((s, f) => s + f.rating, 0) / rows.length) * 10) / 10 : null
  res.json({ count: rows.length, avg_rating: avg, items: rows })
})

// ===================== U =====================

// PATCH /api/feedback/:id { code, email?, rating?, text? } — автор правит свой отзыв (без лимита по времени)
router.patch('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const { code, email } = validate(req.body, fields.ticketLookup)
  const data = validate(req.body, fields.feedback, { partial: true })
  const ticket = await findOwnTicket(req, code, email)

  const { rows: [fb] } = await query('SELECT registration_id FROM feedback WHERE id = $1', [id])
  if (!fb || fb.registration_id !== ticket.id) throw notFound('Отзыв не найден')

  const { rows } = await query(updateQuery('feedback', id, data))
  res.json(rows[0])
})

// ===================== D =====================

// DELETE /api/feedback/:id — только админ
router.delete('/:id', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const { rowCount } = await query('DELETE FROM feedback WHERE id = $1', [id])
  if (!rowCount) throw notFound('Отзыв не найден')
  await audit(req.user.id, 'feedback.delete', 'feedback', id)
  res.status(204).end()
})

export default router
