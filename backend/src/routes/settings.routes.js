// /api/settings — правила сайта. Одна строка в таблице settings: Create и Delete нет нарочно.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { updateQuery } from '../lib/sql.js'
import { audit, getSettings } from '../lib/helpers.js'
import { requireAdmin } from '../middleware/auth.js'

const router = Router()

// R — GET /api/settings/public — то, что нужно фронту для всех (название, можно ли брать билет без аккаунта)
router.get('/public', async (req, res) => {
  const s = await getSettings()
  res.json({ brand: s.brand, guest_registration_enabled: s.guest_registration_enabled })
})

// R — GET /api/settings — все настройки (админ)
router.get('/', requireAdmin, async (req, res) => {
  res.json(await getSettings())
})

// U — PATCH /api/settings
router.patch('/', requireAdmin, async (req, res) => {
  const data = validate(req.body, fields.settings, { partial: true })
  if (data.student_domains) data.student_domains = data.student_domains.map(d => d.toLowerCase().replace(/^@/, ''))
  const { rows } = await query(updateQuery('settings', 1, { ...data, updated_by: req.user.id }))
  await audit(req.user.id, 'settings.update', 'settings', 1, data)
  res.json(rows[0])
})

export default router
