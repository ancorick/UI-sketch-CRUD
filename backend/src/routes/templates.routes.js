// /api/email-templates — три письма гостю: confirm (билет), remind (напоминание), after (после ивента).
// Create и Delete НЕТ нарочно: писем ровно три, их можно только читать и править.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { notFound } from '../lib/http-errors.js'
import { audit } from '../lib/helpers.js'
import { requireStaff } from '../middleware/auth.js'

const router = Router()
router.use(requireStaff)

const KEYS = ['confirm', 'remind', 'after']
const keyParam = key => {
  if (!KEYS.includes(key)) throw notFound('Такого письма нет. Есть: ' + KEYS.join(', '))
  return key
}

// Подстановка переменных: «Привет, {name}!» → «Привет, Анна!»
export function renderTemplate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (match, name) => vars[name] ?? match)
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

// POST /api/email-templates/:key/test — «отправить тест себе» (демо: возвращаем, как выглядело бы письмо)
router.post('/:key/test', async (req, res) => {
  const { rows } = await query('SELECT * FROM email_templates WHERE key = $1', [keyParam(req.params.key)])
  const vars = { name: req.user.first_name, event: 'Как попасть в IT без диплома', date: '12 дек · 18:00', place: 'Ереван, Tumo Center' }
  res.json({
    to: req.user.email,
    subject: renderTemplate(rows[0].subject, vars),
    body: renderTemplate(rows[0].body, vars),
    message: 'Демо: реальной отправки нет, вот как выглядело бы письмо',
  })
})

export default router
