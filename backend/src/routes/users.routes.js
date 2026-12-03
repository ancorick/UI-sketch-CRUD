// /api/users — управление пользователями. ТОЛЬКО админ.
//
// Статусы аккаунта (state machine):
//   pending ──approve──► active ──block──► blocked ──unblock──► active
//      └─────reject────► rejected
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { insertQuery, intParam, transition, updateQuery } from '../lib/sql.js'
import { conflict, forbidden, notFound } from '../lib/http-errors.js'
import { audit, USER_FIELDS } from '../lib/helpers.js'
import { requireAdmin } from '../middleware/auth.js'
import { sendMail } from '../lib/mail.js'

const ROLE_LABELS = { guest: 'Пользователь', student: 'Студент', teacher: 'Преподаватель', staff: 'Организатор', admin: 'Админ' }

const router = Router()
router.use(requireAdmin)

// Нельзя блокировать, удалять, понижать самого себя — иначе можно остаться без админа.
function notMe(req, id) {
  if (id === req.user.id) throw forbidden('Это действие нельзя применить к своему аккаунту')
}

// ===================== R — чтение =====================

// GET /api/users?q=анна&role=student&status=pending
router.get('/', async (req, res) => {
  const f = validate(req.query, fields.userFilter, { partial: true })
  const where = []
  const params = []

  if (f.status) {
    params.push(f.status)
    where.push(`status = $${params.length}`)
  } else {
    where.push(`status <> 'deleted'`) // удалённых по умолчанию не показываем
  }
  if (f.role) {
    params.push(f.role)
    where.push(`role = $${params.length}`)
  }
  if (f.q) {
    params.push(`%${f.q}%`)
    where.push(`(first_name || ' ' || last_name || ' ' || email) ILIKE $${params.length}`)
  }

  const { rows } = await query(
    `SELECT ${USER_FIELDS} FROM users WHERE ${where.join(' AND ')} ORDER BY created_at DESC`,
    params,
  )
  res.json(rows)
})

// GET /api/users/:id — карточка пользователя + немного статистики
router.get('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const { rows } = await query(
    `SELECT ${USER_FIELDS},
       (SELECT count(*)::int FROM registrations r WHERE r.user_id = users.id) AS tickets_count,
       (SELECT count(*)::int FROM posts p WHERE p.author_id = users.id)        AS posts_count
     FROM users WHERE id = $1`,
    [id],
  )
  if (!rows[0]) throw notFound('Пользователь не найден')
  res.json(rows[0])
})

// ===================== C — создание =====================

// POST /api/users — админ создаёт аккаунт (сразу active, с временным паролем)
router.post('/', async (req, res) => {
  const data = validate(req.body, fields.userByAdmin)
  const { password, ...rest } = data
  const row = {
    ...rest,
    password_hash: await bcrypt.hash(password, 10),
    status: 'active',
    approved_by: req.user.id,
    approved_at: new Date(),
  }
  const { rows } = await query(insertQuery('users', row, USER_FIELDS))
  await audit(req.user.id, 'user.create', 'user', rows[0].id, { role: row.role })
  res.status(201).json(rows[0])
})

// ===================== U — изменение =====================

// PATCH /api/users/:id — имя, фамилия, телефон, роль
router.patch('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const data = validate(req.body, fields.userEditByAdmin, { partial: true })
  if (data.role) notMe(req, id)
  const { rows } = await query(updateQuery('users', id, data, USER_FIELDS))
  if (!rows[0]) throw notFound('Пользователь не найден')
  await audit(req.user.id, 'user.update', 'user', id, data)
  res.json(rows[0])
})

// POST /api/users/:id/approve { role? } — подтвердить pending-аккаунт.
// Три решения админа:
//   1) {}                    → «Принять»: дать ту роль, которую человек попросил (requested_role);
//   2) { role: 'student' }   → выбрать другую роль в дропдауне и подтвердить под ней;
//   3) POST /:id/reject      → отклонить заявку (маршрут ниже).
router.post('/:id/approve', async (req, res) => {
  const id = intParam(req.params.id)
  const { role } = validate(req.body, fields.approveUser, { partial: true })
  const { rows } = await query('SELECT role, requested_role FROM users WHERE id = $1', [id])
  if (!rows[0]) throw notFound('Пользователь не найден')
  const granted = role ?? rows[0].requested_role ?? rows[0].role
  const user = await transition('users', id, ['pending'],
    { status: 'active', role: granted, status_reason: null, approved_by: req.user.id, approved_at: new Date() },
    { returning: USER_FIELDS, error: 'Подтвердить можно только аккаунт, который ждёт подтверждения' })
  await audit(req.user.id, 'user.approve', 'user', id, { requested: rows[0].requested_role, granted })
  await sendMail({
    to: user.email, kind: 'account', subject: 'Аккаунт подтверждён',
    body: `Привет, ${user.first_name}! Администратор подтвердил аккаунт. Ваша роль: «${ROLE_LABELS[granted]}».`,
    link: '#/login', linkLabel: 'Войти',
  })
  res.json(user)
})

// POST /api/users/:id/reject { reason } — отклонить заявку
router.post('/:id/reject', async (req, res) => {
  const id = intParam(req.params.id)
  const { reason } = validate(req.body, fields.reason)
  const user = await transition('users', id, ['pending'],
    { status: 'rejected', status_reason: reason || null },
    { returning: USER_FIELDS, error: 'Отклонить можно только аккаунт, который ждёт подтверждения' })
  await audit(req.user.id, 'user.reject', 'user', id, { reason })
  await sendMail({
    to: user.email, kind: 'account', subject: 'Заявка на аккаунт отклонена',
    body: `Привет, ${user.first_name}! Администратор отклонил заявку.${reason ? '\nПричина: ' + reason : ''}\nБилеты на ивенты можно брать и без аккаунта.`,
  })
  res.json(user)
})

// POST /api/users/:id/block { reason }
router.post('/:id/block', async (req, res) => {
  const id = intParam(req.params.id)
  notMe(req, id)
  const { reason } = validate(req.body, fields.reason)
  const user = await transition('users', id, ['active', 'pending'],
    { status: 'blocked', status_reason: reason || null },
    { returning: USER_FIELDS, error: 'Заблокировать можно только активный или ожидающий аккаунт' })
  await audit(req.user.id, 'user.block', 'user', id, { reason })
  res.json(user)
})

// POST /api/users/:id/unblock
router.post('/:id/unblock', async (req, res) => {
  const id = intParam(req.params.id)
  const user = await transition('users', id, ['blocked', 'rejected'],
    { status: 'active', status_reason: null },
    { returning: USER_FIELDS, error: 'Разблокировать можно только заблокированный или отклонённый аккаунт' })
  await audit(req.user.id, 'user.unblock', 'user', id)
  res.json(user)
})

// POST /api/users/:id/password { password } — админ задаёт временный пароль
router.post('/:id/password', async (req, res) => {
  const id = intParam(req.params.id)
  const { password } = validate(req.body, { password: fields.signup.password })
  const { rowCount } = await query('UPDATE users SET password_hash = $1 WHERE id = $2',
    [await bcrypt.hash(password, 10), id])
  if (!rowCount) throw notFound('Пользователь не найден')
  await audit(req.user.id, 'user.password_reset', 'user', id)
  res.json({ message: 'Временный пароль установлен' })
})

// ===================== D — удаление =====================

// DELETE /api/users/:id — жёсткое удаление строки.
// Билеты остаются (registrations.user_id станет NULL — см. ON DELETE SET NULL в schema.sql).
router.delete('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  notMe(req, id)
  const { rows } = await query('SELECT role FROM users WHERE id = $1', [id])
  if (!rows[0]) throw notFound('Пользователь не найден')
  if (rows[0].role === 'admin') throw conflict('Админа удалить нельзя: сначала смените ему роль')
  await query('DELETE FROM users WHERE id = $1', [id])
  await audit(req.user.id, 'user.delete', 'user', id)
  res.status(204).end()
})

export default router
