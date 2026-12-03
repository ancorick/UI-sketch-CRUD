// Проверка входных данных (то, что прислал фронт в req.body или req.query).
//
// Главная идея — БЕЛЫЙ СПИСОК: validate() возвращает НОВЫЙ объект только с полями из rules.
// Всё лишнее отбрасывается. Поэтому пользователь не сможет прислать { role: 'admin' } в профиле:
// поля role просто нет в правилах профиля.
import { badRequest } from './http-errors.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}(:\d{2})?$/

/**
 * @param input   req.body или req.query
 * @param rules   { поле: { type, required, min, max, values, nullable } }
 *                type: string | text | password | email | int | bool | date | time | enum | tags
 * @param partial true для PATCH: поля, которых нет в запросе, просто пропускаем
 */
export function validate(input, rules, { partial = false } = {}) {
  const src = input ?? {}
  const out = {}
  const errors = {}

  for (const [key, rule] of Object.entries(rules)) {
    const raw = src[key]

    if (raw === undefined) {
      if (!partial && rule.required) errors[key] = 'Обязательное поле'
      continue
    }

    const isEmpty = raw === null || (typeof raw === 'string' && raw.trim() === '')
    if (isEmpty) {
      if (rule.required) errors[key] = 'Обязательное поле'
      else out[key] = emptyValue(rule)
      continue
    }

    const [value, error] = check(raw, rule)
    if (error) errors[key] = error
    else out[key] = value
  }

  if (Object.keys(errors).length) throw badRequest('Проверьте поля формы', errors)
  return out
}

// Что записать в базу, если поле прислали пустым
function emptyValue(rule) {
  if (rule.type === 'tags') return []
  if ((rule.type === 'string' || rule.type === 'text') && !rule.nullable) return ''
  return null
}

function check(v, r) {
  switch (r.type) {
    case 'string':
    case 'text':
    case 'password': {
      if (typeof v !== 'string' && typeof v !== 'number') return [null, 'Ожидается строка']
      const s = r.type === 'password' ? String(v) : String(v).trim() // пароль не обрезаем: пробел — тоже символ
      if (r.min && s.length < r.min) return [null, `Минимум ${r.min} символов`]
      if (r.max && s.length > r.max) return [null, `Максимум ${r.max} символов`]
      return [s]
    }
    case 'email': {
      const s = String(v).trim().toLowerCase()
      return EMAIL.test(s) && s.length <= 254 ? [s] : [null, 'Нужна почта вида name@mail.am']
    }
    case 'int': {
      const n = Number(v)
      if (!Number.isInteger(n)) return [null, 'Нужно целое число']
      if (r.min !== undefined && n < r.min) return [null, `Не меньше ${r.min}`]
      if (r.max !== undefined && n > r.max) return [null, `Не больше ${r.max}`]
      return [n]
    }
    case 'bool':
      if (typeof v === 'boolean') return [v]
      if (v === 'true' || v === 'false') return [v === 'true']
      return [null, 'Ожидается true или false']
    case 'date':
      return DATE.test(v) && !Number.isNaN(Date.parse(v)) ? [v] : [null, 'Дата в формате ГГГГ-ММ-ДД']
    case 'time':
      return TIME.test(v) ? [v] : [null, 'Время в формате ЧЧ:ММ']
    case 'enum':
      return r.values.includes(v) ? [v] : [null, 'Допустимо: ' + r.values.join(', ')]
    case 'tags': {
      // принимаем и массив ['IT', 'карьера'], и строку 'IT, карьера'
      const list = Array.isArray(v) ? v : String(v).split(',')
      const tags = [...new Set(list.map(t => String(t).trim()).filter(Boolean))]
      if (tags.length > 20) return [null, 'Не больше 20 значений']
      if (tags.some(t => t.length > 40)) return [null, 'Каждое значение — до 40 символов']
      return [tags]
    }
    default:
      throw new Error('Неизвестный тип правила: ' + r.type)
  }
}
