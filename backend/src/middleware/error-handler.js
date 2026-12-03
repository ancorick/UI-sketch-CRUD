// Последний middleware: ловит ЛЮБУЮ ошибку из маршрутов и отвечает понятным JSON.
// Express 5 сам передаёт сюда ошибки из async-функций — try/catch в каждом маршруте не нужен.
import { HttpError } from '../lib/http-errors.js'

// Понятные сообщения для нарушений UNIQUE (код PostgreSQL 23505), по имени ограничения
const UNIQUE = {
  users_email_key: 'Эта почта уже зарегистрирована',
  registrations_event_id_email_key: 'Эта почта уже записана на ивент',
  feedback_registration_id_key: 'Отзыв по этому билету уже есть — его можно отредактировать',
}

// ... и для нарушений CHECK (код 23514)
const CHECK = {
  events_ready_check: 'Чтобы опубликовать ивент, нужны название, дата и место',
}

// eslint-disable-next-line no-unused-vars -- Express узнаёт обработчик ошибок по 4 аргументам
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, fields: err.fields })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Тело запроса — невалидный JSON' })
  }

  // Ошибки PostgreSQL: у них есть код (https://www.postgresql.org/docs/current/errcodes-appendix.html)
  switch (err.code) {
    case '23505': return res.status(409).json({ error: UNIQUE[err.constraint] || 'Такая запись уже существует' })
    case '23503': return res.status(409).json({ error: 'Связанная запись не найдена, или на эту запись ссылаются другие' })
    case '23514': return res.status(400).json({ error: CHECK[err.constraint] || `Нарушено правило базы: ${err.constraint}` })
    case '23502': return res.status(400).json({ error: `Не заполнено обязательное поле: ${err.column}` })
    case '22P02':
    case '22007':
    case '22008': return res.status(400).json({ error: 'Неверный формат данных' })
  }

  console.error(err)
  res.status(500).json({ error: 'Внутренняя ошибка сервера' })
}
