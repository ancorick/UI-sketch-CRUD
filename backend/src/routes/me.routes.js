// /api/me — «я»: свой профиль, пароль, удаление аккаунта, мои билеты.
// Все маршруты только для вошедших (requireAuth).
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { updateQuery } from '../lib/sql.js'
import { badRequest, conflict } from '../lib/http-errors.js'
import { audit, USER_FIELDS } from '../lib/helpers.js'
import { requireAuth } from '../middleware/auth.js'
import { sendVerifyMail } from './auth.routes.js'

const router = Router()
router.use(requireAuth)

// R — GET /api/me — мой профиль
router.get('/', async (req, res) => {
  const { rows } = await query(`SELECT ${USER_FIELDS} FROM users WHERE id = $1`, [req.user.id])
  res.json(rows[0])
})

// U — PATCH /api/me — изменить имя, фамилию, телефон
// Почту поменять нельзя (нарочно): от неё зависит роль «студент» и привязка билетов.
router.patch('/', async (req, res) => {
  const data = validate(req.body, fields.profile, { partial: true })
  const { rows } = await query(updateQuery('users', req.user.id, data, USER_FIELDS))
  res.json(rows[0])
})

// U — PATCH /api/me/password — сменить пароль (нужен текущий)
router.patch('/password', async (req, res) => {
  const data = validate(req.body, fields.passwordChange)
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id])
  if (!(await bcrypt.compare(data.current_password, rows[0].password_hash))) {
    throw badRequest('Проверьте поля формы', { current_password: 'Текущий пароль не подходит' })
  }
  const hash = await bcrypt.hash(data.new_password, 10)
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id])
  await audit(req.user.id, 'user.password_change', 'user', req.user.id)
  res.json({ message: 'Пароль изменён' })
})

// D — DELETE /api/me — удалить свой аккаунт (мягко: обезличиваем, а не стираем строку)
// Тело: { "password": "..." } — подтверждение паролем, чтобы не удалить случайно.
router.delete('/', async (req, res) => {
  const { password } = validate(req.body, { password: { type: 'password', required: true } })
  const { rows } = await query('SELECT password_hash, role FROM users WHERE id = $1', [req.user.id])
  if (!(await bcrypt.compare(password, rows[0].password_hash))) {
    throw badRequest('Проверьте поля формы', { password: 'Пароль не подходит' })
  }
  if (rows[0].role === 'admin') {
    const admins = await query(`SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND status = 'active'`)
    if (admins.rows[0].n <= 1) throw conflict('Вы последний админ. Сначала назначьте другого админа')
  }

  // Почту заменяем, чтобы её можно было зарегистрировать заново. password_hash = '!' — под ним войти невозможно.
  await query(
    `UPDATE users SET status = 'deleted', deleted_at = now(),
       first_name = 'Удалённый', last_name = 'пользователь',
       email = 'deleted-' || id || '@deleted.local', phone = NULL, password_hash = '!'
     WHERE id = $1`,
    [req.user.id],
  )
  await audit(req.user.id, 'user.delete_self', 'user', req.user.id)
  res.status(204).end()
})

// POST /api/me/verify-email — отправить письмо «подтвердите почту» ещё раз
router.post('/verify-email', async (req, res) => {
  const { rows } = await query('SELECT id, first_name, email, email_verified_at FROM users WHERE id = $1', [req.user.id])
  if (rows[0].email_verified_at) throw conflict('Почта уже подтверждена')
  await sendVerifyMail(rows[0])
  res.json({ message: `Письмо отправлено на ${rows[0].email}. Откройте «Почту (демо)»` })
})

// R — GET /api/me/tickets — мои билеты (по аккаунту или по почте)
// Отдаём только то, что нужно билету: код (для QR), название, время, адрес. Никакой статистики ивента.
router.get('/tickets', async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.code, r.first_name, r.last_name, r.status, r.checked_in_at, r.created_at,
            e.id AS event_id, e.title, e.event_date, e.event_time, e.place, e.status AS event_status,
            f.id AS feedback_id
     FROM registrations r
     JOIN events e ON e.id = r.event_id
     LEFT JOIN feedback f ON f.registration_id = r.id
     WHERE r.user_id = $1 OR r.email = $2
     ORDER BY e.event_date DESC NULLS LAST`,
    [req.user.id, req.user.email],
  )
  res.json(rows)
})

export default router
