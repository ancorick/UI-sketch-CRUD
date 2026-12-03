// /api/admin — сводка для админки: обзор, очередь модерации, журнал действий. Только чтение.
import { Router } from 'express'
import { query } from '../db.js'
import { validate } from '../lib/validate.js'
import { USER_FIELDS } from '../lib/helpers.js'
import { requireAdmin } from '../middleware/auth.js'

const router = Router()
router.use(requireAdmin)

// GET /api/admin/overview — плитки на экране «Обзор» и блок «Что требует внимания»
router.get('/overview', async (req, res) => {
  const { rows } = await query(`
    SELECT
      (SELECT count(*)::int FROM users WHERE status <> 'deleted')                        AS users,
      (SELECT count(*)::int FROM users WHERE status = 'pending')                         AS pending_users,
      (SELECT count(*)::int FROM users WHERE status = 'blocked')                         AS blocked_users,
      (SELECT count(*)::int FROM events)                                                 AS events,
      (SELECT count(*)::int FROM events WHERE status = 'draft')                          AS draft_events,
      (SELECT count(*)::int FROM events WHERE status = 'pending')                        AS pending_events,
      (SELECT count(*)::int FROM events WHERE status = 'published' AND about = '')       AS events_without_about,
      (SELECT count(*)::int FROM registrations)                                          AS registrations,
      (SELECT count(DISTINCT email)::int FROM registrations WHERE user_id IS NULL)        AS guests_without_account,
      (SELECT count(*)::int FROM posts)                                                  AS posts,
      (SELECT count(*)::int FROM posts WHERE status = 'pending')                         AS pending_posts,
      (SELECT count(*)::int FROM feedback)                                               AS feedback
  `)
  res.json(rows[0])
})

// GET /api/admin/moderation — всё, что ждёт решения админа, одним запросом для экрана «Модерация»
router.get('/moderation', async (req, res) => {
  const [users, posts, events] = await Promise.all([
    query(`SELECT ${USER_FIELDS} FROM users WHERE status = 'pending' ORDER BY created_at`),
    query(`SELECT p.*, e.title AS event_title FROM posts p LEFT JOIN events e ON e.id = p.event_id
           WHERE p.status = 'pending' ORDER BY p.created_at`),
    // Ивенты на проверке + кто автор (преподаватель или организатор) — чтобы админ видел, от кого заявка
    query(`SELECT e.*, u.first_name || ' ' || u.last_name AS author_name, u.role AS author_role, u.email AS author_email
           FROM events e LEFT JOIN users u ON u.id = e.created_by
           WHERE e.status = 'pending' ORDER BY e.updated_at`),
  ])
  res.json({ users: users.rows, posts: posts.rows, events: events.rows })
})

// GET /api/admin/audit-log?limit=50 — журнал действий (только чтение: историю не меняем)
router.get('/audit-log', async (req, res) => {
  const { limit } = validate(req.query, { limit: { type: 'int', min: 1, max: 500 } }, { partial: true })
  const { rows } = await query(
    `SELECT a.*, u.email AS actor_email, u.first_name || ' ' || u.last_name AS actor_name
     FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.id DESC LIMIT $1`,
    [limit ?? 50],
  )
  res.json(rows)
})

export default router
