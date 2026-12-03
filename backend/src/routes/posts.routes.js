// /api/posts — лента: новости, анонсы, истории
//
// Статусы поста (state machine):
//   (staff создаёт) ──► pending ──approve──► published ──hide──► hidden ──unhide──► published
//                          └──reject──► rejected ──(автор правит)──► pending
//   Админ публикует сразу. Если в настройках require_post_approval = false — staff тоже сразу.
import { Router } from 'express'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { insertQuery, intParam, transition, updateQuery } from '../lib/sql.js'
import { forbidden, notFound } from '../lib/http-errors.js'
import { audit, getSettings, isAdmin, seesStudentEvents } from '../lib/helpers.js'
import { requireAdmin, requireAuth, requireStaff } from '../middleware/auth.js'

const router = Router()

const POST_FIELDS = `p.*, e.title AS event_title,
  (SELECT count(*)::int FROM post_likes l WHERE l.post_id = p.id) AS likes`

async function loadPost(id) {
  const { rows } = await query('SELECT * FROM posts WHERE id = $1', [id])
  if (!rows[0]) throw notFound('Пост не найден')
  return rows[0]
}

// Редактировать/удалять пост может его автор или админ
function canManage(user, post) {
  return isAdmin(user) || post.author_id === user.id
}

// ===================== R =====================

// GET /api/posts — публичная лента: закреплённые сверху, потом новые
router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT ${POST_FIELDS},
       EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked_by_me
     FROM posts p LEFT JOIN events e ON e.id = p.event_id
     WHERE p.status = 'published' AND ($2 OR p.students_only = false)
     ORDER BY p.pinned DESC, p.published_at DESC`,
    [req.user?.id ?? null, seesStudentEvents(req.user)],
  )
  res.json(rows)
})

// GET /api/posts/manage?status=pending — все посты для организатора/админа
router.get('/manage', requireStaff, async (req, res) => {
  const { status } = validate(req.query, {
    status: { type: 'enum', values: ['pending', 'published', 'rejected', 'hidden'] },
  }, { partial: true })
  const { rows } = await query(
    `SELECT ${POST_FIELDS} FROM posts p LEFT JOIN events e ON e.id = p.event_id
     WHERE ($1::post_status IS NULL OR p.status = $1)
     ORDER BY p.created_at DESC`,
    [status ?? null],
  )
  res.json(rows)
})

// ===================== C =====================

// POST /api/posts
router.post('/', requireStaff, async (req, res) => {
  const data = validate(req.body, fields.post)
  const settings = await getSettings()
  const publishNow = isAdmin(req.user) || !settings.require_post_approval

  const row = {
    ...data,
    author_id: req.user.id,
    author_name: data.author_name || `${req.user.first_name} ${req.user.last_name}`,
    status: publishNow ? 'published' : 'pending',
    ...(publishNow && { published_at: new Date(), approved_by: req.user.id, approved_at: new Date() }),
  }
  const { rows } = await query(insertQuery('posts', row))
  await audit(req.user.id, publishNow ? 'post.publish' : 'post.submit', 'post', rows[0].id)
  res.status(201).json(rows[0])
})

// POST /api/posts/:id/like — лайк (только с аккаунтом). Повторный лайк ничего не ломает: ON CONFLICT DO NOTHING
router.post('/:id/like', requireAuth, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await loadPost(id)
  if (post.status !== 'published') throw notFound('Пост не найден')
  await query('INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, req.user.id])
  res.status(201).json({ liked: true })
})

// ===================== U =====================

// PATCH /api/posts/:id — автор или админ. Если staff правит пост, а модерация включена — пост снова уходит на проверку.
router.patch('/:id', requireStaff, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await loadPost(id)
  if (!canManage(req.user, post)) throw forbidden('Можно править только свои посты')

  const data = validate(req.body, fields.post, { partial: true })
  const settings = await getSettings()
  if (!isAdmin(req.user) && settings.require_post_approval && post.status !== 'pending') {
    Object.assign(data, { status: 'pending', review_note: null, published_at: null })
  }
  const { rows } = await query(updateQuery('posts', id, data))
  await audit(req.user.id, 'post.update', 'post', id)
  res.json(rows[0])
})

// POST /api/posts/:id/approve — админ публикует пост с модерации
router.post('/:id/approve', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const now = new Date()
  const post = await transition('posts', id, ['pending'],
    { status: 'published', review_note: null, approved_by: req.user.id, approved_at: now, published_at: now },
    { error: 'Одобрить можно только пост на модерации' })
  await audit(req.user.id, 'post.approve', 'post', id)
  res.json(post)
})

// POST /api/posts/:id/reject { reason }
router.post('/:id/reject', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const { reason } = validate(req.body, fields.reason)
  const post = await transition('posts', id, ['pending'],
    { status: 'rejected', review_note: reason || 'Отклонено модератором' },
    { error: 'Отклонить можно только пост на модерации' })
  await audit(req.user.id, 'post.reject', 'post', id, { reason })
  res.json(post)
})

// POST /api/posts/:id/hide и /unhide — убрать из ленты без удаления (мягкое удаление = Update)
router.post('/:id/hide', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await transition('posts', id, ['published'], { status: 'hidden', pinned: false },
    { error: 'Скрыть можно только опубликованный пост' })
  await audit(req.user.id, 'post.hide', 'post', id)
  res.json(post)
})

router.post('/:id/unhide', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await transition('posts', id, ['hidden'], { status: 'published' },
    { error: 'Вернуть можно только скрытый пост' })
  await audit(req.user.id, 'post.unhide', 'post', id)
  res.json(post)
})

// POST /api/posts/:id/pin и /unpin — закрепить сверху ленты (админ)
router.post('/:id/pin', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await transition('posts', id, ['published'], { pinned: true },
    { error: 'Закрепить можно только опубликованный пост' })
  res.json(post)
})

router.post('/:id/unpin', requireAdmin, async (req, res) => {
  const id = intParam(req.params.id)
  const { rows } = await query('UPDATE posts SET pinned = false WHERE id = $1 RETURNING *', [id])
  if (!rows[0]) throw notFound('Пост не найден')
  res.json(rows[0])
})

// ===================== D =====================

// DELETE /api/posts/:id — автор или админ
router.delete('/:id', requireStaff, async (req, res) => {
  const id = intParam(req.params.id)
  const post = await loadPost(id)
  if (!canManage(req.user, post)) throw forbidden('Можно удалять только свои посты')
  await query('DELETE FROM posts WHERE id = $1', [id])
  await audit(req.user.id, 'post.delete', 'post', id)
  res.status(204).end()
})

// DELETE /api/posts/:id/like — убрать лайк
router.delete('/:id/like', requireAuth, async (req, res) => {
  const id = intParam(req.params.id)
  await query('DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2', [id, req.user.id])
  res.status(204).end()
})

export default router
