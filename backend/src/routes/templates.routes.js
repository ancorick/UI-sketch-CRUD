// /api/email-templates — три письма гостю: confirm (билет), remind (напоминание), after (после ивента).
// Create и Delete НЕТ нарочно: писем ровно три, их можно только читать и править.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { notFound } from '../lib/http-errors.js'
import { audit } from '../lib/helpers.js'
import { requireStaff } from '../middleware/auth.js'
import { renderTemplate, sendMail } from '../lib/mail.js'

const router = Router()
router.use(requireStaff)

const KEYS = ['confirm', 'remind', 'after']
const keyParam = key => {
  if (!KEYS.includes(key)) throw notFound('Такого письма нет. Есть: ' + KEYS.join(', '))
  return key
}

// R — GET /api/email-templates
router.get('/', async (req, res) => {
  const { rows } = await query(`SELECT * FROM email_templates ORDER BY array_position($1::text[], key)`, [KEYS])
  res.json(rows)
})

// R — GET /api/email-templates/:key
router.get('/:key', async (req, res) => {
  const { rows } = await query('SELECT * FROM email_templates WHERE key = $1', [keyParam(req.params.key)])
  res.json(rows[0])
})

// U — PUT /api/email-templates/:key { subject, body } — PUT, потому что всегда присылаем письмо целиком
router.put('/:key', async (req, res) => {
  const key = keyParam(req.params.key)
  const data = validate(req.body, fields.emailTemplate)
  const { rows } = await query(
    'UPDATE email_templates SET subject = $1, body = $2, updated_by = $3 WHERE key = $4 RETURNING *',
    [data.subject, data.body, req.user.id, key],
  )
  await audit(req.user.id, 'template.update', 'email_template', null, { key })
  res.json(rows[0])
})

// POST /api/email-templates/:key/test — «отправить тест себе»: письмо приходит в демо-почту на сайте
router.post('/:key/test', async (req, res) => {
  const { rows } = await query('SELECT * FROM email_templates WHERE key = $1', [keyParam(req.params.key)])
  const vars = { name: req.user.first_name, event: 'Как попасть в IT без диплома', date: '12 дек · 18:00', place: 'Ереван, Tumo Center' }
  const mail = await sendMail({
    to: req.user.email, kind: 'test',
    subject: '[Тест] ' + renderTemplate(rows[0].subject, vars),
    body: renderTemplate(rows[0].body, vars),
  })
  res.json({ ...mail, to: mail.to_email, message: `Тест отправлен в демо-почту: ${mail.to_email}` })
})

export default router
