// Одноразовые ссылки из писем: «сбросить пароль» (reset) и «подтвердить почту» (verify).
//
// Как это устроено:
// 1. createToken() придумывает случайную строку (токен) и кладёт в базу ТОЛЬКО её SHA-256.
// 2. Сам токен уходит человеку в письме: #/reset/<токен>.
// 3. useToken() получает токен со страницы, считает его SHA-256 и ищет в базе.
//    Ссылка работает один раз и только до expires_at.
import crypto from 'node:crypto'
import { query } from '../db.js'
import { badRequest } from './http-errors.js'

const sha256 = text => crypto.createHash('sha256').update(text).digest('hex')

// Сколько живёт ссылка: сброс пароля — 1 час, подтверждение почты — 1 сутки
export const TOKEN_TTL_MINUTES = { reset: 60, verify: 24 * 60 }

export async function createToken(userId, kind) {
  // Старые неиспользованные ссылки того же вида гасим: рабочей остаётся только последняя
  await query('UPDATE auth_tokens SET used_at = now() WHERE user_id = $1 AND kind = $2 AND used_at IS NULL', [userId, kind])
  const token = crypto.randomBytes(24).toString('base64url')
  await query(
    `INSERT INTO auth_tokens (user_id, kind, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
    [userId, kind, sha256(token), TOKEN_TTL_MINUTES[kind]],
  )
  return token
}

// Проверить токен и сразу «погасить» его. Возвращает id пользователя.
export async function useToken(token, kind) {
  const { rows } = await query(
    `UPDATE auth_tokens SET used_at = now()
     WHERE token_hash = $1 AND kind = $2 AND used_at IS NULL AND expires_at > now()
     RETURNING user_id`,
    [sha256(token), kind],
  )
  if (!rows[0]) throw badRequest('Ссылка недействительна или устарела. Запросите новую')
  return rows[0].user_id
}
