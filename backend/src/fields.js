// =====================================================================
//  ВСЕ ПОЛЯ (филды), которые API принимает от клиента, и правила их проверки.
//  Имена полей = имена колонок в базе (db/schema.sql) = имена полей форм на фронте.
//
//  Если поля здесь нет — клиент не может его изменить (см. lib/validate.js, «белый список»).
//  Например, status, password_hash, created_by сюда не входят: их ставит только сервер.
// =====================================================================
import { ROLES, SELF_ROLES } from './lib/helpers.js'

const name = { type: 'string', required: true, max: 60 }
const phone = { type: 'string', max: 30, nullable: true }

// ---------- Пользователь ----------
export const signup = {               // POST /api/auth/register — человек сам создаёт аккаунт
  first_name: name,
  last_name: name,
  email: { type: 'email', required: true },
  password: { type: 'password', required: true, min: 6, max: 100 },
  phone,
  // «Кто вы?» — роль, которую человек просит. Не даёт прав сама по себе: решает админ.
  requested_role: { type: 'enum', values: SELF_ROLES },
}

export const login = {                // POST /api/auth/login
  email: { type: 'email', required: true },
  password: { type: 'password', required: true },
}

export const forgotPassword = {       // POST /api/auth/forgot
  email: { type: 'email', required: true },
}

export const resetPassword = {        // POST /api/auth/reset — новый пароль по ссылке из письма
  token: { type: 'string', required: true, max: 100 },
  password: { type: 'password', required: true, min: 6, max: 100 },
}

export const emailToken = {           // POST /api/auth/verify-email — подтверждение почты по ссылке
  token: { type: 'string', required: true, max: 100 },
}

export const profile = {              // PATCH /api/me — свой профиль (почту и роль менять нельзя)
  first_name: name,
  last_name: name,
  phone,
}

export const passwordChange = {       // PATCH /api/me/password
  current_password: { type: 'password', required: true },
  new_password: { type: 'password', required: true, min: 6, max: 100 },
}

export const userByAdmin = {          // POST /api/users — админ создаёт пользователя (роль задаёт сразу)
  first_name: name,
  last_name: name,
  email: { type: 'email', required: true },
  password: { type: 'password', required: true, min: 6, max: 100 },
  phone,
  role: { type: 'enum', values: ROLES, required: true },
}

export const approveUser = {          // POST /api/users/:id/approve { role? } — дропдаун в модерации
  role: { type: 'enum', values: ROLES }, // пусто = подтвердить ту роль, что человек попросил
}

export const userEditByAdmin = {      // PATCH /api/users/:id
  ...profile,
  role: { type: 'enum', values: ROLES },
}

export const userFilter = {           // GET /api/users?q=&role=&status=
  q: { type: 'string', max: 100 },
  role: { type: 'enum', values: ROLES },
  status: { type: 'enum', values: ['pending', 'active', 'blocked', 'rejected', 'deleted'] },
}

// ---------- Ивент ----------
export const EVENT_KINDS = ['event', 'lesson', 'consultation']

export const event = {                // POST /api/events, PATCH /api/events/:id
  kind: { type: 'enum', values: EVENT_KINDS },
  title: { type: 'string', max: 140 },
  about: { type: 'text', max: 5000 },
  event_date: { type: 'date', nullable: true },
  event_time: { type: 'time', nullable: true },
  place: { type: 'string', max: 200 },
  is_online: { type: 'bool' },
  price: { type: 'int', min: 0, max: 10_000_000 },
  capacity: { type: 'int', min: 1, max: 100_000 },
  students_only: { type: 'bool' },
  tags: { type: 'tags' },
  cover_url: { type: 'string', max: 500, nullable: true },
  ask_phone: { type: 'bool' },
  ask_source: { type: 'bool' },
}

export const eventSearch = {          // GET /api/events?q=&price=&format=&tag=&audience=&kind=&mine=
  q: { type: 'string', max: 100 },
  kind: { type: 'enum', values: EVENT_KINDS },
  mine: { type: 'bool' },             // только мои ивенты (для преподавателя и организатора)
  price: { type: 'enum', values: ['any', 'free', 'paid'] },
  format: { type: 'enum', values: ['any', 'online', 'offline'] },
  tag: { type: 'string', max: 40 },
  audience: { type: 'enum', values: ['all', 'students', 'open'] },
}

// ---------- Регистрация на ивент (билет) ----------
export const registration = {         // POST /api/events/:id/registrations
  first_name: name,
  last_name: name,
  email: { type: 'email', required: true },
  phone,
  source: { type: 'string', max: 200, nullable: true },
}

export const registrationEdit = {     // PATCH /api/registrations/:id — организатор правит опечатки
  first_name: name,
  last_name: name,
  phone,
  source: { type: 'string', max: 200, nullable: true },
}

export const ticketLookup = {         // гость доказывает, что билет его: код + почта
  code: { type: 'string', required: true, max: 20 },
  email: { type: 'email' },
}

// ---------- Отзыв ----------
export const feedback = {
  rating: { type: 'int', required: true, min: 1, max: 5 },
  text: { type: 'text', max: 2000 },
}

// ---------- Пост ----------
export const post = {
  text: { type: 'text', required: true, max: 3000 },
  type: { type: 'enum', values: ['announcement', 'results', 'story', 'notice', 'tip'], required: true },
  author_name: { type: 'string', max: 100 },
  author_title: { type: 'string', max: 100 },
  event_id: { type: 'int', min: 1, nullable: true },
  students_only: { type: 'bool' },
}

// ---------- Шаблон письма ----------
export const emailTemplate = {
  subject: { type: 'string', required: true, max: 200 },
  body: { type: 'text', required: true, max: 5000 },
}

// ---------- Чек-лист ----------
export const checklist = {
  title: { type: 'string', required: true, max: 100 },
  description: { type: 'text', max: 1000 },
}

export const checklistItem = {
  text: { type: 'string', required: true, max: 200 },
  done: { type: 'bool' },
  position: { type: 'int', min: 0 },
}

// ---------- Настройки сайта ----------
export const settings = {
  brand: { type: 'string', required: true, max: 60 },
  student_domains: { type: 'tags' },
  default_capacity: { type: 'int', min: 1, max: 100_000 },
  guest_registration_enabled: { type: 'bool' },
  require_account_approval: { type: 'bool' },
  require_post_approval: { type: 'bool' },
  require_event_approval: { type: 'bool' },
}

// ---------- Причина (для отклонения, блокировки, отмены) ----------
export const reason = {
  reason: { type: 'text', max: 500 },
}
