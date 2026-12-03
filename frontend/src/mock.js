// =====================================================================
//  Тестовые данные для скетча.
//  ИМЕНА ПОЛЕЙ = ИМЕНА КОЛОНОК В БАЗЕ (backend/db/schema.sql) = поля в JSON ответах API.
//  Когда скетч станет настоящим фронтом, эти объекты заменятся ответами fetch('/api/...').
// =====================================================================

// ---------- Подписи для enum-значений ----------
export const LABELS = {
  role: { guest: 'Гость', student: 'Студент', teacher: 'Преподаватель', staff: 'Организатор', admin: 'Админ' },
  user_status: { pending: 'Ждёт подтверждения', active: 'Активен', blocked: 'Заблокирован', rejected: 'Отклонён', deleted: 'Удалён' },
  event_status: { draft: 'Черновик', pending: 'На проверке', published: 'Опубликован', cancelled: 'Отменён', done: 'Прошёл' },
  event_kind: { event: 'Мероприятие', lesson: 'Занятие', consultation: 'Консультация' },
  registration_status: { active: 'Действует', cancelled: 'Аннулирован' },
  post_status: { pending: 'На модерации', published: 'Опубликован', rejected: 'Отклонён', hidden: 'Скрыт' },
  post_type: { announcement: 'Анонс', results: 'Итоги', story: 'История', notice: 'Объявление', tip: 'Совет' },
  template_key: { confirm: 'Подтверждение', remind: 'Напоминание', after: 'После ивента' },
}

// ---------- Форматирование ----------
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
export const fmtDate = (date, time) => {
  if (!date) return 'дата не задана'
  const [, m, d] = date.split('-')
  return `${+d} ${MON[+m - 1]}${time ? ' · ' + time.slice(0, 5) : ''}`
}
export const fmtDateTime = iso => (iso ? new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
export const money = price => (price ? Number(price).toLocaleString('ru-RU') + ' ֏' : 'Бесплатно')
export const fullName = u => (u ? `${u.first_name} ${u.last_name}` : '')
export const initials = u => (u ? (u.first_name[0] || '') + (u.last_name[0] || '') : '?')

// ---------- settings (одна строка) ----------
export const settings = {
  brand: 'PICSART ACADEMY',
  student_domains: ['student.am'],
  default_capacity: 50,
  guest_registration_enabled: true,
  require_account_approval: true,
  require_post_approval: true,
  require_event_approval: true,   // у преподавателя проверка всегда, у организатора — по этой настройке
  updated_at: '2026-12-01T10:00:00Z',
}

// ---------- users ----------
const u = (id, first_name, last_name, email, role, status, extra = {}) => ({
  id, first_name, last_name, email, phone: null, role, requested_role: role, status, status_reason: null,
  approved_at: status === 'active' ? '2026-09-01T10:00:00Z' : null,
  last_login_at: status === 'active' ? '2026-12-01T18:20:00Z' : null,
  created_at: '2026-09-01T10:00:00Z', ...extra,
})
export const users = [
  u(1, 'Анна', 'Саакян', 'anna@student.am', 'student', 'active', { phone: '+374 99 123456' }),
  u(2, 'Давид', 'Оганесян', 'david@mail.am', 'guest', 'active'),
  u(3, 'Организатор', 'Академии', 'staff@picsart.academy', 'staff', 'active'),
  u(4, 'Администратор', 'Event Hub', 'admin@picsart.academy', 'admin', 'active'),
  u(5, 'Лилит', 'Асатрян', 'lilit@student.am', 'student', 'pending', { created_at: '2026-12-01T09:12:00Z' }),
  // requested_role — роль, которую человек выбрал при регистрации («Кто вы?»); role — действующая, пока безопасная
  u(6, 'Карен', 'Петросян', 'karen@mail.am', 'guest', 'pending', { requested_role: 'teacher', created_at: '2026-12-02T08:40:00Z' }),
  u(7, 'Спам', 'Бот', 'spam@mail.am', 'guest', 'blocked', { status_reason: 'Рассылка спама в комментариях' }),
  u(8, 'Анаит', 'Мартиросян', 'teacher@picsart.academy', 'teacher', 'active'),
  u(9, 'Арам', 'Саргсян', 'aram@mail.am', 'guest', 'pending', { requested_role: 'staff', created_at: '2026-12-02T10:05:00Z' }),
]
// Кто «смотрит» экран — для шапки и прав
export const viewer = { guest: null, user: users[1], student: users[0], teacher: users[7], staff: users[2], admin: users[3] }

// ---------- events ----------
const ev = (id, title, event_date, event_time, place, price, capacity, students_only, status, tags, extra = {}) => ({
  id, kind: 'event', author_name: 'Организатор Академии', author_role: 'staff', title, about: `Описание ивента «${title}». Что будет, кому полезно, что взять с собой.`,
  event_date, event_time, place, is_online: place === 'Онлайн', price, capacity, students_only, tags,
  cover_url: null, ask_phone: false, ask_source: false, status, review_note: null, cancel_reason: null,
  is_full: false, registered_count: 0, checked_in_count: 0, created_by: 3, ...extra,
})
export const events = [
  ev(1, 'Как попасть в IT без диплома', '2026-12-12', '18:00', 'Ереван, Tumo Center', 0, 120, false, 'published', ['IT', 'карьера', 'без диплома'], { ask_source: true, registered_count: 86, checked_in_count: 0 }),
  ev(2, 'Ночь профессий: 6 профессий за вечер', '2026-12-15', '19:00', 'Онлайн', 5000, 300, false, 'published', ['профессии', 'онлайн'], { registered_count: 41 }),
  ev(3, 'День открытых дверей', '2026-12-18', '11:00', 'Ереван, ул. Абовяна 12', 0, 80, false, 'published', ['учёба', 'поступление'], { ask_phone: true, registered_count: 12 }),
  ev(4, 'Закрытая встреча: смена направления', '2026-12-20', '19:00', 'Академия, зал 2', 0, 40, true, 'published', ['студенты'], { registered_count: 9 }),
  ev(5, 'Воркшоп: новая ветка в твоей сфере', '2026-12-27', '17:00', 'Академия, лаб. 4', 2000, 25, true, 'published', ['воркшоп', 'практика'], { is_full: true, registered_count: 25 }),
  ev(6, 'Открытый день: осень', '2026-10-20', '11:00', 'Ереван, ул. Абовяна 12', 0, 80, false, 'done', ['открытый день'], { registered_count: 64, checked_in_count: 51 }),
  ev(7, 'Карьерный вечер', null, null, '', 0, 60, false, 'draft', ['карьера'], { about: '' }),
  ev(8, 'Мастер-класс: портфолио с нуля', '2027-01-15', '16:00', 'Академия, зал 1', 0, 30, false, 'pending', ['портфолио']),
  ev(9, 'Хакатон выходного дня', '2026-12-06', '10:00', 'Академия, зал 3', 0, 50, false, 'cancelled', ['хакатон'], { cancel_reason: 'Спикер заболел, перенесём на весну', registered_count: 18 }),
  // Ивенты преподавателя (created_by: 8): занятия и консультации для своих студентов
  ev(10, 'Разбор домашних работ: UX-кейсы', '2026-12-10', '18:30', 'Академия, ауд. 5', 0, 25, true, 'published', ['студенты', 'UX/UI'],
    { kind: 'lesson', created_by: 8, author_name: 'Анаит Мартиросян', registered_count: 14, checked_in_count: 0 }),
  ev(11, 'Консультация перед экзаменом по Figma', '2026-12-16', '17:00', 'Онлайн', 0, 25, true, 'pending', ['студенты', 'Figma'],
    { kind: 'consultation', created_by: 8, author_name: 'Анаит Мартиросян', author_role: 'teacher' }),
  ev(12, 'Занятие: основы прототипирования', '2026-12-22', '18:00', 'Академия, ауд. 5', 0, 25, true, 'draft', ['студенты', 'UX/UI'],
    { kind: 'lesson', created_by: 8, author_name: 'Анаит Мартиросян', about: '', review_note: 'Добавьте описание: что студенты должны принести с собой' }),
]
export const eventById = id => events.find(e => e.id === id)
// «Мой ли это ивент» — как флаг is_mine в ответе API
export const isMine = (event, user) => !!user && event.created_by === user.id

// ---------- registrations (билеты) ----------
const reg = (id, code, event_id, first_name, last_name, email, extra = {}) => ({
  id, code, event_id, user_id: null, first_name, last_name, email, phone: null, source: null,
  status: 'active', checked_in_at: null, crm_sent_at: null, created_at: '2026-11-20T12:00:00Z', has_account: false, ...extra,
})
export const registrations = [
  reg(1, 'EH-TEST0001', 1, 'Анна', 'Саакян', 'anna@student.am', { user_id: 1, has_account: true, source: 'Instagram' }),
  reg(2, 'EH-TEST0002', 1, 'Давид', 'Оганесян', 'david@mail.am', { user_id: 2, has_account: true, source: 'Друзья' }),
  reg(3, 'EH-TEST0003', 1, 'Мариам', 'Карапетян', 'mariam@mail.am', { source: 'Сайт' }),
  reg(4, 'EH-TEST0004', 5, 'Анна', 'Саакян', 'anna@student.am', { user_id: 1, has_account: true }),
  reg(6, 'EH-TEST0006', 6, 'Нарек', 'Мкртчян', 'narek@mail.am', { checked_in_at: '2026-10-20T11:05:00Z', crm_sent_at: '2026-10-21T09:00:00Z' }),
  reg(7, 'EH-TEST0007', 6, 'Тигран', 'Пашинян', 'tigran@mail.am', { checked_in_at: '2026-10-20T11:07:00Z' }),
  reg(8, 'EH-TEST0008', 6, 'Давид', 'Оганесян', 'david@mail.am', { user_id: 2, has_account: true, checked_in_at: '2026-10-20T11:12:00Z' }),
  reg(9, 'EH-TEST0009', 6, 'Элен', 'Григорян', 'elen@mail.am'),
  reg(10, 'EH-TEST0010', 9, 'Давид', 'Оганесян', 'david@mail.am', { user_id: 2, has_account: true }),
]
// «Мои билеты» как отдаёт GET /api/me/tickets (у Давида есть билет на отменённый ивент)
export const myTickets = registrations.filter(r => r.email === 'david@mail.am').map(r => {
  const e = eventById(r.event_id)
  return { ...r, title: e.title, event_date: e.event_date, event_time: e.event_time, place: e.place, event_status: e.status, feedback_id: r.id === 8 ? 2 : null }
})

// ---------- feedback ----------
export const feedback = [
  { id: 1, registration_id: 6, rating: 5, text: 'Очень понятно рассказали про профессии', created_at: '2026-10-21T10:00:00Z', first_name: 'Нарек', last_name: 'Мкртчян', email: 'narek@mail.am', event_id: 6, event_title: 'Открытый день: осень' },
  { id: 2, registration_id: 8, rating: 4, text: 'Хотелось бы больше практики', created_at: '2026-10-21T12:00:00Z', first_name: 'Давид', last_name: 'Оганесян', email: 'david@mail.am', event_id: 6, event_title: 'Открытый день: осень' },
  { id: 3, registration_id: 7, rating: 3, text: '', created_at: '2026-10-22T08:00:00Z', first_name: 'Тигран', last_name: 'Пашинян', email: 'tigran@mail.am', event_id: 6, event_title: 'Открытый день: осень' },
]

// ---------- posts ----------
const post = (id, author_name, author_title, type, status, text, extra = {}) => ({
  id, author_id: 3, author_name, author_title, type, text, event_id: null, event_title: null, students_only: false,
  pinned: false, status, review_note: null, published_at: status === 'published' ? '2026-12-01T10:00:00Z' : null,
  created_at: '2026-11-30T10:00:00Z', likes: 0, liked_by_me: false, ...extra,
})
export const posts = [
  post(5, 'Picsart Academy', 'Организатор', 'announcement', 'published', 'Открыли регистрацию на «Как попасть в IT без диплома». 120 мест, вход свободный.', { pinned: true, event_id: 1, event_title: 'Как попасть в IT без диплома', likes: 24 }),
  post(4, 'Анна Саакян', 'Выпускница, спикер', 'story', 'published', 'Три года назад я не знала, что такое UX. Сейчас работаю дизайнером продукта. Расскажу, как к этому пришла.', { event_id: 2, event_title: 'Ночь профессий: 6 профессий за вечер', likes: 57, liked_by_me: true }),
  post(3, 'Picsart Academy', 'Организатор', 'results', 'published', 'Открытый день прошёл. Спасибо всем, кто пришёл и задавал вопросы!', { likes: 18 }),
  post(2, 'Отдел студенческой жизни', 'Только студентам', 'notice', 'published', 'Открыта запись на закрытую встречу про смену направления. Мест мало.', { students_only: true, event_id: 4, event_title: 'Закрытая встреча: смена направления', likes: 12 }),
  post(1, 'Picsart Academy', 'Организатор', 'tip', 'published', 'Не знаешь, с чего начать? Открой поиск и введи, что тебе интересно: «IT», «онлайн», «бесплатно».', { likes: 31 }),
  post(6, 'Picsart Academy', 'Организатор', 'announcement', 'pending', 'Ждём всех на Дне открытых дверей! Покажем аудитории и познакомим с преподавателями.', { event_id: 3, event_title: 'День открытых дверей' }),
  post(7, 'Picsart Academy', 'Организатор', 'notice', 'rejected', 'СРОЧНО!!! ВСЕ СЮДА!!!', { review_note: 'Капс и восклицательные знаки — перепишите спокойнее' }),
  post(8, 'Picsart Academy', 'Организатор', 'tip', 'hidden', 'Старый совет про летний набор.', {}),
]

// ---------- email_templates ----------
export const templates = [
  { key: 'confirm', subject: 'Твой билет — {event}', body: 'Привет, {name}! Ниже твой QR, время и адрес. Покажи QR на входе.' },
  { key: 'remind', subject: 'Завтра: {event}', body: 'Напоминаем: {date}, {place}. Возьми телефон с QR из письма.' },
  { key: 'after', subject: 'Спасибо, что пришёл!', body: 'Это единственное письмо без подписки. Чтобы получать новости постоянно, создай аккаунт.' },
]

// ---------- checklists ----------
export const checklists = [
  {
    id: 1, title: 'Выпускной', description: 'Чек-лист подготовки', items_total: 5, items_done: 2,
    items: ['Утвердить дату выпускного', 'Забронировать зал', 'Собрать список выпускников', 'Отправить приглашения', 'Найти фотографа']
      .map((text, i) => ({ id: i + 1, checklist_id: 1, text, done: i < 2, position: i })),
  },
  {
    id: 2, title: 'Визиты гостей и партнёров', description: 'Чек-лист подготовки', items_total: 4, items_done: 1,
    items: ['Согласовать дату визита', 'Составить список гостей', 'Подготовить маршрут по академии', 'Отправить follow-up']
      .map((text, i) => ({ id: i + 10, checklist_id: 2, text, done: i < 1, position: i })),
  },
]

// ---------- admin ----------
export const overview = {
  users: 8, pending_users: 3, blocked_users: 1, events: 12, draft_events: 2, pending_events: 2,
  events_without_about: 0, registrations: 10, guests_without_account: 6, posts: 8, pending_posts: 1, feedback: 3,
}

export const auditLog = [
  { id: 6, actor_name: 'Администратор Event Hub', actor_email: 'admin@picsart.academy', action: 'user.approve', entity: 'user', entity_id: 8, details: {}, created_at: '2026-12-02T09:30:00Z' },
  { id: 5, actor_name: 'Организатор Академии', actor_email: 'staff@picsart.academy', action: 'post.submit', entity: 'post', entity_id: 6, details: {}, created_at: '2026-12-02T09:10:00Z' },
  { id: 4, actor_name: null, actor_email: null, action: 'registration.create', entity: 'registration', entity_id: 11, details: { event_id: 1 }, created_at: '2026-12-02T08:55:00Z' },
  { id: 3, actor_name: 'Организатор Академии', actor_email: 'staff@picsart.academy', action: 'event.cancel', entity: 'event', entity_id: 9, details: { reason: 'Спикер заболел' }, created_at: '2026-12-01T17:00:00Z' },
  { id: 2, actor_name: 'Администратор Event Hub', actor_email: 'admin@picsart.academy', action: 'user.block', entity: 'user', entity_id: 7, details: { reason: 'Спам' }, created_at: '2026-12-01T12:00:00Z' },
  { id: 1, actor_name: null, actor_email: null, action: 'system.seed', entity: 'system', entity_id: null, details: {}, created_at: '2026-12-01T10:00:00Z' },
]
