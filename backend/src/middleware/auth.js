// Аутентификация (КТО ты) и авторизация (ЧТО тебе можно).
//
// Как работает вход:
// 1. POST /api/auth/login → сервер проверяет пароль и выдаёт JWT-токен (подписанная строка с id пользователя).
// 2. Фронт хранит токен и в каждом запросе шлёт заголовок:  Authorization: Bearer <токен>
// 3. loadUser проверяет подпись токена и ЗАНОВО читает пользователя из базы.
//    Поэтому если админ заблокировал человека, доступ пропадает сразу, а не когда истечёт токен.
import jwt from 'jsonwebtoken'
import { query } from '../db.js'
import { config } from '../config.js'
import { forbidden, unauthorized } from '../lib/http-errors.js'

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })
}

// Работает на КАЖДОМ запросе. Нет заголовка → req.user = undefined (гость). Плохой токен → 401.
export async function loadUser(req, res, next) {
  const header = req.get('authorization')
  if (!header) return next()

  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) throw unauthorized('Заголовок Authorization должен быть вида «Bearer <токен>»')

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    throw unauthorized('Сессия истекла, войдите снова')
  }

  const { rows } = await query(
    'SELECT id, first_name, last_name, email, role, status FROM users WHERE id = $1',
    [payload.sub],
  )
  const user = rows[0]
  if (!user || user.status !== 'active') throw unauthorized('Аккаунт недоступен, войдите снова')

  req.user = user
  next()
}

// Охранники маршрутов. Пример: router.post('/', requireStaff, handler)
// Скрытая кнопка на фронте — НЕ защита. Защита — вот эти проверки на сервере.
export function requireAuth(req, res, next) {
  if (!req.user) throw unauthorized()
  next()
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) throw unauthorized()
  if (!roles.includes(req.user.role)) throw forbidden()
  next()
}

export const requireStaff = requireRole('staff', 'admin')
// Создатели ивентов. Чей именно ивент — проверяется уже в маршруте (canManageEvent).
export const requireCreator = requireRole('teacher', 'staff', 'admin')
export const requireAdmin = requireRole('admin')
