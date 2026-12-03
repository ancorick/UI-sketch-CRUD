// /api/checklists — чек-листы организатора (Выпускной, Визиты партнёров) и их пункты.
// Классический CRUD «родитель → дети»: чек-лист содержит пункты. Удалил чек-лист — пункты удалились каскадом.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { insertQuery, intParam, updateQuery } from '../lib/sql.js'
import { notFound } from '../lib/http-errors.js'
import { requireStaff } from '../middleware/auth.js'

const router = Router()
router.use(requireStaff)

// ===================== Чек-листы =====================

// R — GET /api/checklists — список с прогрессом «готово X из Y»
router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT c.*,
       count(i.id)::int                      AS items_total,
       count(i.id) FILTER (WHERE i.done)::int AS items_done
     FROM checklists c LEFT JOIN checklist_items i ON i.checklist_id = c.id
     GROUP BY c.id ORDER BY c.created_at`,
  )
  res.json(rows)
})

// R — GET /api/checklists/:id — чек-лист вместе с пунктами
router.get('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const { rows } = await query('SELECT * FROM checklists WHERE id = $1', [id])
  if (!rows[0]) throw notFound('Чек-лист не найден')
  const items = await query('SELECT * FROM checklist_items WHERE checklist_id = $1 ORDER BY position, id', [id])
  res.json({ ...rows[0], items: items.rows })
})

// C — POST /api/checklists
router.post('/', async (req, res) => {
  const data = validate(req.body, fields.checklist)
  const { rows } = await query(insertQuery('checklists', { ...data, created_by: req.user.id }))
  res.status(201).json(rows[0])
})

// U — PATCH /api/checklists/:id
router.patch('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const data = validate(req.body, fields.checklist, { partial: true })
  const { rows } = await query(updateQuery('checklists', id, data))
  if (!rows[0]) throw notFound('Чек-лист не найден')
  res.json(rows[0])
})

// D — DELETE /api/checklists/:id
router.delete('/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const { rowCount } = await query('DELETE FROM checklists WHERE id = $1', [id])
  if (!rowCount) throw notFound('Чек-лист не найден')
  res.status(204).end()
})

// ===================== Пункты чек-листа =====================

// C — POST /api/checklists/:id/items { text } — новый пункт в конец списка
router.post('/:id/items', async (req, res) => {
  const checklistId = intParam(req.params.id)
  const data = validate(req.body, fields.checklistItem)
  const { rows: [{ next }] } = await query(
    'SELECT coalesce(max(position) + 1, 0) AS next FROM checklist_items WHERE checklist_id = $1', [checklistId])
  const { rows } = await query(insertQuery('checklist_items', { position: next, ...data, checklist_id: checklistId }))
  res.status(201).json(rows[0])
})

// U — PATCH /api/checklists/items/:itemId { text?, done?, position? } — например, поставить галочку
router.patch('/items/:itemId', async (req, res) => {
  const id = intParam(req.params.itemId)
  const data = validate(req.body, fields.checklistItem, { partial: true })
  const { rows } = await query(updateQuery('checklist_items', id, data))
  if (!rows[0]) throw notFound('Пункт не найден')
  res.json(rows[0])
})

// D — DELETE /api/checklists/items/:itemId
router.delete('/items/:itemId', async (req, res) => {
  const id = intParam(req.params.itemId)
  const { rowCount } = await query('DELETE FROM checklist_items WHERE id = $1', [id])
  if (!rowCount) throw notFound('Пункт не найден')
  res.status(204).end()
})

export default router
