// Тестовые данные. Повторяют прототип event-hub-react + добавляют pending-состояния для модерации.
// Пароль у всех тестовых аккаунтов: 123456 (в базе лежит только его bcrypt-хеш).
import bcrypt from 'bcryptjs'

export async function seed(db) {
  const hash = await bcrypt.hash('123456', 10)

  // ---------- Настройки (одна строка, остальное — значения по умолчанию из schema.sql) ----------
  await db.query(`INSERT INTO settings (id) VALUES (1)`)

  // ---------- Пользователи ----------
  const U = {} // ключ → id, чтобы дальше ссылаться: U.staff, U.anna ...
  const users = [
    // ключ     имя              фамилия      почта                      роль       статус
    ['anna',   'Анна',          'Саакян',    'anna@student.am',         'student', 'active'],
    ['david',  'Давид',         'Оганесян',  'david@mail.am',           'guest',   'active'],
    ['staff',  'Организатор',   'Академии',  'staff@picsart.academy',   'staff',   'active'],
    ['admin',  'Администратор', 'Event Hub', 'admin@picsart.academy',   'admin',   'active'],
    ['teacher','Анаит',         'Мартиросян','teacher@picsart.academy', 'teacher', 'active'],
    ['lilit',  'Лилит',         'Асатрян',   'lilit@student.am',        'student', 'pending'],
    ['karen',  'Карен',         'Петросян',  'karen@mail.am',           'guest',   'pending'],
    ['spam',   'Спам',          'Бот',       'spam@mail.am',            'guest',   'blocked'],
  ]
  for (const [key, first, last, email, role, status] of users) {
    const { rows } = await db.query(
      `INSERT INTO users (first_name, last_name, email, password_hash, role, status, status_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [first, last, email, hash, role, status, status === 'blocked' ? 'Рассылка спама в комментариях' : null],
    )
    U[key] = rows[0].id
  }
  await db.query(`UPDATE users SET approved_by = $1, approved_at = now() WHERE status = 'active'`, [U.admin])
  // Какую роль просили при регистрации (для заявок в модерации)
  await db.query(`UPDATE users SET requested_role = role`)
  await db.query(`UPDATE users SET requested_role = 'teacher' WHERE id = $1`, [U.karen])   // просит «преподаватель»
  const aram = await db.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, role, requested_role, status)
     VALUES ('Арам', 'Саргсян', 'aram@mail.am', $1, 'guest', 'staff', 'pending') RETURNING id`, [hash])
  U.aram = aram.rows[0].id                                                                     // просит «организатор»

  // ---------- Ивенты ----------
  const E = {}
  const events = [
    // ключ  название                                   дата          время    место                      онлайн цена  мест студ.  статус       тел.   откуда  теги
    ['it',     'Как попасть в IT без диплома',          '2026-12-12', '18:00', 'Ереван, Tumo Center',     false, 0,    120, false, 'published', false, true,  ['IT', 'карьера', 'без диплома', 'первая работа']],
    ['night',  'Ночь профессий: 6 профессий за вечер',  '2026-12-15', '19:00', 'Онлайн',                  true,  5000, 300, false, 'published', false, false, ['профессии', 'карьера', 'онлайн']],
    ['open',   'День открытых дверей',                  '2026-12-18', '11:00', 'Ереван, ул. Абовяна 12',  false, 0,    80,  false, 'published', true,  false, ['учёба', 'поступление', 'академия']],
    ['switch', 'Закрытая встреча: смена направления',   '2026-12-20', '19:00', 'Академия, зал 2',         false, 0,    40,  true,  'published', false, false, ['студенты', 'смена направления']],
    ['work',   'Воркшоп: новая ветка в твоей сфере',    '2026-12-27', '17:00', 'Академия, лаб. 4',        false, 2000, 2,   true,  'published', false, false, ['воркшоп', 'практика', 'студенты']],
    ['autumn', 'Открытый день: осень',                  '2026-10-20', '11:00', 'Ереван, ул. Абовяна 12',  false, 0,    80,  false, 'done',      false, false, ['открытый день']],
    ['draft',  'Карьерный вечер (черновик)',            null,         null,    '',                        false, 0,    60,  false, 'draft',     false, false, ['карьера']],
    ['review', 'Мастер-класс: портфолио с нуля',        '2027-01-15', '16:00', 'Академия, зал 1',         false, 0,    30,  false, 'pending',   false, true,  ['портфолио', 'дизайн']],
    ['hack',   'Хакатон выходного дня',                 '2026-12-06', '10:00', 'Академия, зал 3',         false, 0,    50,  false, 'cancelled', false, false, ['хакатон']],
  ]
  for (const [key, title, date, time, place, online, price, cap, stu, status, phone, source, tags] of events) {
    const { rows } = await db.query(
      `INSERT INTO events (title, about, event_date, event_time, place, is_online, price, capacity, students_only,
                           status, ask_phone, ask_source, tags, created_by, published_at, cancel_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
      [title, title === 'Карьерный вечер (черновик)' ? '' : `Описание ивента «${title}». Что будет, кому полезно, что взять с собой.`,
        date, time, place, online, price, cap, stu, status, phone, source, tags, U.staff,
        ['published', 'done', 'cancelled'].includes(status) ? new Date() : null,
        status === 'cancelled' ? 'Спикер заболел, перенесём на весну' : null],
    )
    E[key] = rows[0].id
  }

  // ---------- Ивенты преподавателя: занятия и консультации для своих студентов ----------
  const teacherEvents = [
    // ключ       тип             название                                   дата          время    место               статус       комментарий модератора
    ['t_lesson',  'lesson',       'Разбор домашних работ: UX-кейсы',         '2026-12-10', '18:30', 'Академия, ауд. 5', 'published', null],
    ['t_consult', 'consultation', 'Консультация перед экзаменом по Figma',   '2026-12-16', '17:00', 'Онлайн',           'pending',   null],
    ['t_draft',   'lesson',       'Занятие: основы прототипирования',        '2026-12-22', '18:00', 'Академия, ауд. 5', 'draft',     'Добавьте описание: что студенты должны принести с собой'],
  ]
  for (const [key, kind, title, date, time, place, status, note] of teacherEvents) {
    const { rows } = await db.query(
      `INSERT INTO events (kind, title, about, event_date, event_time, place, is_online, capacity, students_only,
                           status, review_note, tags, created_by, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 25, true, $8, $9, $10, $11, $12) RETURNING id`,
      [kind, title, status === 'draft' ? '' : `${title}. Для студентов группы UX/UI.`, date, time, place, place === 'Онлайн',
        status, note, ['студенты', 'UX/UI'], U.teacher, status === 'published' ? new Date() : null],
    )
    E[key] = rows[0].id
  }

  // ---------- Регистрации (билеты). Коды фиксированные — удобно проверять вход вручную. ----------
  const R = {}
  const regs = [
    // ключ       код             ивент     пользователь  имя        фамилия       почта               пришёл
    ['anna_it',   'EH-TEST0001',  'it',     'anna',       'Анна',    'Саакян',     'anna@student.am',  false],
    ['david_it',  'EH-TEST0002',  'it',     'david',      'Давид',   'Оганесян',   'david@mail.am',    false],
    ['mariam_it', 'EH-TEST0003',  'it',     null,         'Мариам',  'Карапетян',  'mariam@mail.am',   false],
    ['anna_work', 'EH-TEST0004',  'work',   'anna',       'Анна',    'Саакян',     'anna@student.am',  false],
    ['lilit_work','EH-TEST0005',  'work',   null,         'Лилит',   'Асатрян',    'lilit@student.am', false],
    ['narek_aut', 'EH-TEST0006',  'autumn', null,         'Нарек',   'Мкртчян',    'narek@mail.am',    true],
    ['tigran_aut','EH-TEST0007',  'autumn', null,         'Тигран',  'Пашинян',    'tigran@mail.am',   true],
    ['david_aut', 'EH-TEST0008',  'autumn', 'david',      'Давид',   'Оганесян',   'david@mail.am',    true],
    ['elen_aut',  'EH-TEST0009',  'autumn', null,         'Элен',    'Григорян',   'elen@mail.am',     false],
    ['david_hack','EH-TEST0010',  'hack',   'david',      'Давид',   'Оганесян',   'david@mail.am',    false],
    ['anna_tl',   'EH-TEST0011',  't_lesson','anna',      'Анна',    'Саакян',     'anna@student.am',  false],
  ]
  for (const [key, code, ev, user, first, last, email, came] of regs) {
    const { rows } = await db.query(
      `INSERT INTO registrations (code, event_id, user_id, first_name, last_name, email, source, checked_in_at, checked_in_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [code, E[ev], user ? U[user] : null, first, last, email, ev === 'it' ? 'Instagram' : null,
        came ? new Date('2026-10-20T11:05:00Z') : null, came ? U.staff : null],
    )
    R[key] = rows[0].id
  }
  await db.query(`UPDATE registrations SET crm_sent_at = now() WHERE id = $1`, [R.narek_aut])

  // ---------- Отзывы ----------
  await db.query(
    `INSERT INTO feedback (registration_id, rating, text) VALUES ($1, 5, $2), ($3, 4, $4)`,
    [R.narek_aut, 'Очень понятно рассказали про профессии', R.tigran_aut, 'Хотелось бы больше практики'],
  )

  // ---------- Посты ----------
  const P = {}
  const posts = [
    // ключ     автор (users)  подпись                     должность                тип             статус       закреп студ.  ивент
    ['tip',     'staff', 'Picsart Academy',          'Организатор',            'tip',          'published', false, false, null,
      'Не знаешь, с чего начать? Открой поиск и введи, что тебе интересно: «IT», «онлайн», «бесплатно».'],
    ['notice',  'staff', 'Отдел студенческой жизни', 'Только студентам',       'notice',       'published', false, true,  'switch',
      'Открыта запись на закрытую встречу про смену направления. Мест мало, записывайтесь заранее.'],
    ['results', 'staff', 'Picsart Academy',          'Организатор',            'results',      'published', false, false, null,
      'Открытый день прошёл. Спасибо всем, кто пришёл и задавал вопросы!'],
    ['story',   'admin', 'Анна Саакян',              'Выпускница, спикер',     'story',        'published', false, false, 'night',
      'Три года назад я не знала, что такое UX. Сейчас работаю дизайнером продукта. Расскажу, как к этому пришла.'],
    ['announce','staff', 'Picsart Academy',          'Организатор',            'announcement', 'published', true,  false, 'it',
      'Открыли регистрацию на «Как попасть в IT без диплома». 120 мест, вход свободный.'],
    ['waiting', 'staff', 'Picsart Academy',          'Организатор',            'announcement', 'pending',   false, false, 'open',
      'Ждём всех на Дне открытых дверей! Покажем аудитории и познакомим с преподавателями.'],
    ['bad',     'staff', 'Picsart Academy',          'Организатор',            'notice',       'rejected',  false, false, null,
      'СРОЧНО!!! ВСЕ СЮДА!!!'],
  ]
  for (const [key, author, name, title, type, status, pinned, stu, ev, text] of posts) {
    const published = status === 'published'
    const { rows } = await db.query(
      `INSERT INTO posts (author_id, author_name, author_title, type, text, event_id, students_only, pinned, status,
                          review_note, approved_by, approved_at, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
      [U[author], name, title, type, text, ev ? E[ev] : null, stu, pinned, status,
        status === 'rejected' ? 'Капс и восклицательные знаки — перепишите спокойнее' : null,
        published ? U.admin : null, published ? new Date() : null, published ? new Date() : null],
    )
    P[key] = rows[0].id
  }
  await db.query(
    `INSERT INTO post_likes (post_id, user_id) VALUES ($1, $3), ($1, $4), ($2, $3)`,
    [P.story, P.announce, U.anna, U.david],
  )

  // ---------- Шаблоны писем ----------
  await db.query(
    `INSERT INTO email_templates (key, subject, body) VALUES
       ('confirm', 'Твой билет — {event}',      'Привет, {name}! Ниже твой QR, время и адрес. Покажи QR на входе.'),
       ('remind',  'Завтра: {event}',           'Напоминаем: {date}, {place}. Возьми телефон с QR из письма.'),
       ('after',   'Спасибо, что пришёл!',      'Это единственное письмо без подписки. Чтобы получать новости постоянно, создай аккаунт.')`,
  )

  // ---------- Чек-листы ----------
  const lists = {
    'Выпускной': ['Утвердить дату выпускного', 'Забронировать зал', 'Собрать список выпускников', 'Отправить приглашения', 'Найти фотографа'],
    'Визиты гостей и партнёров': ['Согласовать дату визита', 'Составить список гостей', 'Подготовить маршрут по академии', 'Отправить follow-up после визита'],
  }
  for (const [title, items] of Object.entries(lists)) {
    const { rows } = await db.query(
      `INSERT INTO checklists (title, description, created_by) VALUES ($1, 'Чек-лист подготовки', $2) RETURNING id`,
      [title, U.staff],
    )
    for (const [i, text] of items.entries()) {
      await db.query(
        `INSERT INTO checklist_items (checklist_id, text, done, position) VALUES ($1, $2, $3, $4)`,
        [rows[0].id, text, i < 2, i],
      )
    }
  }

  // ---------- Журнал ----------
  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id, details) VALUES
       (NULL, 'system.seed',   'system', NULL, '{"note": "Тестовые данные загружены"}'),
       ($1,   'user.block',    'user',   $2,   '{"reason": "Рассылка спама в комментариях"}'),
       ($3,   'event.cancel',  'event',  $4,   '{"reason": "Спикер заболел"}')`,
    [U.admin, U.spam, U.staff, E.hack],
  )

  return { users: U, events: E, registrations: R, posts: P }
}
