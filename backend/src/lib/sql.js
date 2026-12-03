// Маленькие помощники для типовых SQL-запросов CRUD.
//
// ВАЖНО про безопасность: имена колонок подставляются в текст SQL,
// поэтому сюда можно передавать ТОЛЬКО объект после validate() — там ключи из белого списка.
// Значения всегда идут параметрами $1, $2 ...
import { query } from '../db.js'
import { badRequest, conflict, notFound } from './http-errors.js'

// INSERT INTO table (a, b) VALUES ($1, $2) RETURNING ...
export function insertQuery(table, data, returning = '*') {
  const keys = Object.keys(data)
  const placeholders = keys.map((_, i) => `$${i + 1}`)
  return {
    text: `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING ${returning}`,
    values: Object.values(data),
  }
}

// UPDATE table SET a = $1, b = $2 WHERE id = $3 RETURNING ...
export function updateQuery(table, id, data, returning = '*') {
  const keys = Object.keys(data)
  if (!keys.length) throw badRequest('Нечего обновлять: не передано ни одного поля')
  const set = keys.map((k, i) => `${k} = $${i + 1}`)
  return {
    text: `UPDATE ${table} SET ${set.join(', ')} WHERE id = $${keys.length + 1} RETURNING ${returning}`,
    values: [...Object.values(data), id],
  }
}

// Смена статуса (state machine): обновляем, ТОЛЬКО если текущий статус входит в список `from`.
// Условие стоит прямо в WHERE, поэтому два админа, нажавшие «Подтвердить» одновременно,
// не сломают данные: второй получит 409.
export async function transition(table, id, from, set, { returning = '*', error = 'Действие недоступно' } = {}) {
  const keys = Object.keys(set)
  const assignments = keys.map((k, i) => `${k} = $${i + 1}`)
  const { rows } = await query(
    `UPDATE ${table} SET ${assignments.join(', ')}
     WHERE id = $${keys.length + 1} AND status = ANY($${keys.length + 2})
     RETURNING ${returning}`,
    [...Object.values(set), id, from],
  )
  if (rows[0]) return rows[0]

  const current = await query(`SELECT status FROM ${table} WHERE id = $1`, [id])
  if (!current.rowCount) throw notFound()
  throw conflict(`${error} (текущий статус: ${current.rows[0].status})`)
}

// '/events/abc' → 404, '/events/5' → 5
export function intParam(value) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1) throw notFound()
  return n
}
