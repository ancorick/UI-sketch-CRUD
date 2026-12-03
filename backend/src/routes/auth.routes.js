// /api/auth — регистрация аккаунта и вход
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import * as fields from '../fields.js'
import { validate } from '../lib/validate.js'
import { forbidden, unauthorized } from '../lib/http-errors.js'
import { audit, getSettings, PRIVILEGED_ROLES, roleByEmail, USER_FIELDS } from '../lib/helpers.js'
import { signToken } from '../middleware/auth.js'
import { sendMail } from '../lib/mail.js'
import { createToken, useToken } from '../lib/tokens.js'

// Письмо со ссылкой «подтвердить почту». Используется здесь (после регистрации) и в /api/me/verify-email.
export async function sendVerifyMail(user) {
  const token = await createToken(user.id, 'verify')
  return sendMail({
    to: user.email, kind: 'verify', subject: 'Подтвердите почту',
    body: `Привет, ${user.first_name}! Нажмите кнопку ниже, чтобы подтвердить, что это ваша почта. Ссылка действует 24 часа.`,
    link: `#/verify/${token}`, linkLabel: 'Подтвердить почту',
  })
}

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
  await sendVerifyMail(user) // письмо «подтвердите почту» — в демо-почту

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

// ===================== Восстановление пароля =====================
// 1) POST /api/auth/forgot { email } → письмо со ссылкой #/reset/<токен> (ссылка живёт 1 час)
// 2) POST /api/auth/reset { token, password } → новый пароль
// Ответ на шаге 1 ОДИНАКОВЫЙ, есть такая почта или нет, — чтобы нельзя было проверять, кто зарегистрирован.
router.post('/forgot', async (req, res) => {
  const { email } = validate(req.body, fields.forgotPassword)
  const { rows } = await query(`SELECT id, first_name, email FROM users WHERE email = $1 AND status = 'active'`, [email])
  if (rows[0]) {
    const token = await createToken(rows[0].id, 'reset')
    await sendMail({
      to: rows[0].email, kind: 'reset', subject: 'Сброс пароля',
      body: `Привет, ${rows[0].first_name}! Кто-то (надеемся, вы) попросил сбросить пароль. Ссылка действует 1 час.\nЕсли это были не вы — просто ничего не делайте.`,
      link: `#/reset/${token}`, linkLabel: 'Задать новый пароль',
    })
    await audit(rows[0].id, 'user.password_forgot', 'user', rows[0].id)
  }
  res.json({ message: 'Если такая почта зарегистрирована, мы отправили на неё ссылку для сброса пароля' })
})

router.post('/reset', async (req, res) => {
  const { token, password } = validate(req.body, fields.resetPassword)
  const userId = await useToken(token, 'reset')
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(password, 10), userId])
  await audit(userId, 'user.password_reset_self', 'user', userId)
  res.json({ message: 'Пароль изменён. Войдите с новым паролем' })
})

// ===================== Подтверждение почты =====================
// POST /api/auth/verify-email { token } — по ссылке из письма. Входить не нужно: доказательство — сам токен.
// Пока подтверждение ничего не запрещает (открытый вопрос): аккаунт работает и без него.
router.post('/verify-email', async (req, res) => {
  const { token } = validate(req.body, fields.emailToken)
  const userId = await useToken(token, 'verify')
  const { rows } = await query(
    `UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1 RETURNING email`, [userId])
  await audit(userId, 'user.email_verified', 'user', userId)
  res.json({ message: `Почта ${rows[0].email} подтверждена`, email: rows[0].email })
})

// Выхода (logout) на сервере нет: JWT не хранится на сервере, фронт просто удаляет токен у себя.

export default router
