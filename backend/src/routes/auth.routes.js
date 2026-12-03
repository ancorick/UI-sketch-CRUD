// /api/auth — регистрация аккаунта и вход
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { forbidden, unauthorized } from '../lib/http-errors.js'
import { audit, getSettings, PRIVILEGED_ROLES, roleByEmail, USER_FIELDS } from '../lib/helpers.js'
import { signToken } from '../middleware/auth.js'

const router = Router()

// Названия ролей для сообщений человеку
const ROLE_LABELS = { guest: 'Пользователь', student: 'Студент', teacher: 'Преподаватель', staff: 'Организатор', admin: 'Админ' }

// C — POST /api/auth/register — человек сам создаёт аккаунт
router.post('/register', async (req, res) => {
  const data = validate(req.body, fields.signup)
  const settings = await getSettings()

  // Роль, которую система может дать САМА, без человека: студент — по домену почты, иначе обычный пользователь.
  const autoRole = roleByEmail(data.email, settings.student_domains)
  // Роль, которую человек ПОПРОСИЛ («Кто вы?»). Не выбрал — считаем, что просит автоматическую.
  const requested = data.requested_role ?? autoRole
  // Апрув админа нужен, если просят больше, чем система может подтвердить сама
  // (преподаватель, организатор, «студент» с нестуденческой почтой) — или если так включено в настройках.
  const needsReview = requested !== autoRole || PRIVILEGED_ROLES.includes(requested) || settings.require_account_approval
  const status = needsReview ? 'pending' : 'active'
  // До решения админа действующая роль — безопасная автоматическая. Права даёт только апрув.
  const role = autoRole
  const passwordHash = await bcrypt.hash(data.password, 10)                  // 10 = «стоимость» хеширования

  const { rows } = await query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role, requested_role, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${USER_FIELDS}`,
    [data.first_name, data.last_name, data.email, passwordHash, data.phone ?? null, role, requested, status],
  )
  const user = rows[0]

  // Билеты, взятые раньше без аккаунта на эту почту, привязываем к аккаунту.
  // (В настоящем продукте сначала нужно подтвердить почту письмом — иначе можно «присвоить» чужие билеты.)
  await query('UPDATE registrations SET user_id = $1 WHERE email = $2 AND user_id IS NULL', [user.id, user.email])
  await audit(user.id, 'user.register', 'user', user.id, { requested_role: requested, status })

  res.status(201).json({
    user,
    token: status === 'active' ? signToken(user) : null, // pending-аккаунт не получает токен
    message: status === 'pending'
      ? `Аккаунт создан. Администратор проверит заявку на роль «${ROLE_LABELS[requested]}»`
      : 'Аккаунт создан',
  })
})

// POST /api/auth/login — вход по почте и паролю
router.post('/login', async (req, res) => {
  const { email, password } = validate(req.body, fields.login)

  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email])
  const user = rows[0]

  // Одно сообщение на «нет такой почты» и «неверный пароль» —
  // чтобы по ответу нельзя было узнать, какие почты зарегистрированы.
  const ok = user && (await bcrypt.compare(password, user.password_hash))
  if (!ok) throw unauthorized('Неверная почта или пароль')

  if (user.status === 'pending') throw forbidden('Аккаунт ждёт подтверждения администратора')
  if (user.status === 'blocked') throw forbidden('Аккаунт заблокирован. Напишите организаторам Академии')
  if (user.status === 'rejected') throw forbidden('Заявка на аккаунт отклонена')
  if (user.status !== 'active') throw unauthorized('Неверная почта или пароль')

  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])
  delete user.password_hash // никогда не отдаём хеш наружу

  res.json({ token: signToken(user), user })
})

// Выхода (logout) на сервере нет: JWT не хранится на сервере, фронт просто удаляет токен у себя.

export default router
