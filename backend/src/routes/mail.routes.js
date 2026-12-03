// /api/dev/mail — «Почта (демо)»: письма, которые сервер «отправил» (таблица mail_outbox).
//
// ВНИМАНИЕ: это инструмент РАЗРАБОТКИ, как Mailpit или MailHog. Ящик открыт без входа:
// любой может прочитать любое письмо, включая ссылки сброса пароля.
// Поэтому он выключается настройкой DEMO_MAILBOX=false в .env — и на настоящем сервере должен быть выключен.
import { Router } from 'express'
import { query } from '../db.js'
import { config } from '../config.js'
import { validate } from '../lib/validate.js'
import { intParam } from '../lib/sql.js'
import { notFound } from '../lib/http-errors.js'

const router = Router()

router.use((req, res, next) => {
  if (!config.demoMailbox) throw notFound('Демо-почта выключена (DEMO_MAILBOX=false)')
  next()
})

// GET /api/dev/mail?to=anna@student.am&limit=50 — список писем (новые сверху)
router.get('/', async (req, res) => {
  const { to, limit } = validate(req.query, {
    to: { type: 'string', max: 254 },
    limit: { type: 'int', min: 1, max: 200 },
  }, { partial: true })
  const { rows } = await query(
    `SELECT * FROM mail_outbox WHERE ($1::text IS NULL OR to_email = lower($1)) ORDER BY id DESC LIMIT $2`,
    [to?.trim() || null, limit ?? 50],
  )
  res.json(rows)
})

// GET /api/dev/mail/:id — одно письмо
router.get('/:id', async (req, res) => {
  const { rows } = await query('SELECT * FROM mail_outbox WHERE id = $1', [intParam(req.params.id)])
  if (!rows[0]) throw notFound('Письмо не найдено')
  res.json(rows[0])
})

// DELETE /api/dev/mail — очистить ящик
router.delete('/', async (req, res) => {
  await query('DELETE FROM mail_outbox')
  res.status(204).end()
})

export default router
