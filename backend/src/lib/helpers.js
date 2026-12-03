// Общие функции: роли, настройки, журнал действий.
import { query } from '../db.js'

// ---------- Роли ----------
export const ROLES = ['guest', 'student', 'teacher', 'staff', 'admin']
// Роли, которые человек может ПОПРОСИТЬ при регистрации. Админа попросить нельзя — его назначает только админ.
export const SELF_ROLES = ['guest', 'student', 'teacher', 'staff']
// Эти роли дают права над чужими данными — без подтверждения админа их не получить
export const PRIVILEGED_ROLES = ['teacher', 'staff', 'admin']
export const isStaff = user => user?.role === 'staff' || user?.role === 'admin' // админ умеет всё, что организатор
export const isAdmin = user => user?.role === 'admin'
export const isTeacher = user => user?.role === 'teacher'
// Кто вообще может создавать ивенты: преподаватель (свои), организатор и админ (любые)
export const isCreator = user => ['teacher', 'staff', 'admin'].includes(user?.role)
export const seesStudentEvents = user => ['student', 'teacher', 'staff', 'admin'].includes(user?.role)

// «Мой ли это ивент» и могу ли я им управлять.
// Организатор и админ управляют всеми ивентами, преподаватель — только теми, что создал сам.
export const isMine = (user, event) => !!user && event?.created_by === user.id
export const canManageEvent = (user, event) => isStaff(user) || (isTeacher(user) && isMine(user, event))

// Студент определяется по домену почты (anna@student.am → student).
// В прототипе роль staff/admin тоже угадывалась по почте — в настоящем бэкенде так НЕЛЬЗЯ:
// staff и admin назначает только админ.
export function roleByEmail(email, studentDomains) {
  const domain = email.split('@')[1]
  return studentDomains.map(d => d.toLowerCase()).includes(domain) ? 'student' : 'guest'
}

// ---------- Настройки сайта ----------
export async function getSettings() {
  const { rows } = await query('SELECT * FROM settings WHERE id = 1')
  return rows[0]
}

// ---------- Журнал действий (audit_log) ----------
// audit(req.user?.id, 'event.publish', 'event', 5, { title: '...' })
export function audit(actorId, action, entity, entityId = null, details = {}) {
  return query(
    'INSERT INTO audit_log (actor_id, action, entity, entity_id, details) VALUES ($1, $2, $3, $4, $5)',
    [actorId ?? null, action, entity, entityId, details],
  )
}

// Поля пользователя, которые можно отдавать наружу (без password_hash!)
export const USER_FIELDS = `id, first_name, last_name, email, phone, role, requested_role, status, status_reason,
  approved_at, last_login_at, email_verified_at, created_at, updated_at`
