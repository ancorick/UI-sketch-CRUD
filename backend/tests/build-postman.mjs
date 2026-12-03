// Собирает коллекцию Postman с автотестами API: tests/event-hub.postman_collection.json
//
//   npm run test:build   — пересобрать JSON после правок в этом файле
//   npm run test:api     — прогнать все тесты в терминале (newman = Postman без окна)
//   В Postman: Import → выбрать JSON → правой кнопкой по коллекции → Run collection
//
// Почему не писать JSON руками: в Postman тесты — это JavaScript внутри строк JSON,
// их неудобно править. Здесь каждый запрос — короткая запись, а скрипт превращает её в формат Postman.
//
// Тесты идут ПО ПОРЯДКУ и передают друг другу данные через переменные коллекции
// ({{adminToken}}, {{eventId}}, {{ticketCode}} …). Поэтому запускать коллекцию нужно целиком.
// Нужны запущенные база (npm run db:up) и API (npm run dev). Тестовые аккаунты — из db/seed.js.
import { writeFileSync } from 'node:fs'

// ---------- Короткие помощники для тестовых скриптов ----------
const status = code => `pm.test('Статус ${code}', () => pm.response.to.have.status(${code}));`
const save = (name, expr) => `pm.collectionVariables.set('${name}', ${expr});`
const check = (name, expr) => `pm.test(${JSON.stringify(name)}, () => pm.expect(${expr}).to.be.true);`
const body = 'pm.response.json()'
const errorIs = text => check(`Сообщение: «${text}»`, `${body}.error.includes(${JSON.stringify(text)})`)
const fieldError = field => check(`Ошибка в поле ${field}`, `!!${body}.fields && !!${body}.fields.${field}`)
// Взять токен из последнего письма демо-почты (ссылка вида #/reset/<токен>)
const tokenFromMail = (kind, varName) => [
  `const mail = ${body}.find(m => m.kind === '${kind}');`,
  check(`В демо-почте есть письмо «${kind}»`, '!!mail'),
  `if (mail) ${save(varName, "mail.link.split('/').pop()")}`,
]

// ---------- Запросы по папкам ----------
// r(name, method, path, { auth, body, pre, tests })
//   auth: admin | staff | teacher | student | new | none (по умолчанию none)
const r = (name, method, path, opts = {}) => ({ name, method, path, ...opts })

const folders = [
  ['0. Сервер', [
    r('Сервер и база живы', 'GET', '/health', { tests: [status(200), check('ok = true', `${body}.ok === true`)] }),
    r('Неизвестный маршрут → 404', 'GET', '/nope', { tests: [status(404), errorIs('Маршрут не найден')] }),
  ]],

  ['1. Вход и регистрация', [
    ...[['admin', 'admin@picsart.academy'], ['staff', 'staff@picsart.academy'], ['teacher', 'teacher@picsart.academy'], ['student', 'anna@student.am']].map(([role, email]) =>
      r(`Вход: ${role}`, 'POST', '/auth/login', {
        body: { email, password: '123456' },
        tests: [status(200), check('Есть токен', `typeof ${body}.token === 'string'`), check(`Роль ${role}`, `${body}.user.role === '${role}'`),
          check('Хеш пароля наружу не отдаём', `!('password_hash' in ${body}.user)`), save(`${role}Token`, `${body}.token`)],
      })),
    r('Вход с неверным паролем → 401', 'POST', '/auth/login', { body: { email: 'admin@picsart.academy', password: 'wrong-pass' }, tests: [status(401), errorIs('Неверная почта или пароль')] }),
    r('Регистрация нового аккаунта → 201', 'POST', '/auth/register', {
      pre: [save('newEmail', "'pm' + Date.now() + '@mail.am'")],
      body: { first_name: 'Postman', last_name: 'Тест', email: '{{newEmail}}', password: '123456', requested_role: 'teacher' },
      tests: [status(201), check('Почта сохранена', `${body}.user.email == pm.collectionVariables.get('newEmail')`),
        check('Преподаватель — через апрув: статус pending', `${body}.user.status === 'pending'`),
        check('До апрува токена нет', `${body}.token === null`), save('newUserId', `${body}.user.id`)],
    }),
    r('Та же почта ещё раз → 409', 'POST', '/auth/register', {
      body: { first_name: 'Postman', last_name: 'Тест', email: '{{newEmail}}', password: '123456' }, tests: [status(409)],
    }),
    r('Попросить роль админа нельзя → 400', 'POST', '/auth/register', {
      body: { first_name: 'Хакер', last_name: 'Тест', email: 'hack{{$timestamp}}@mail.am', password: '123456', requested_role: 'admin' }, tests: [status(400), fieldError('requested_role')],
    }),
    r('Пустые поля → 400 с ошибками по полям', 'POST', '/auth/register', { body: { email: 'not-an-email' }, tests: [status(400), fieldError('first_name'), fieldError('email'), fieldError('password')] }),
    r('Вход до апрува → 403', 'POST', '/auth/login', { body: { email: '{{newEmail}}', password: '123456' }, tests: [status(403), errorIs('ждёт подтверждения')] }),
  ]],

  ['2. Письма: сброс пароля и подтверждение почты (демо-почта)', [
    r('Письмо «Подтвердите почту» пришло после регистрации', 'GET', '/dev/mail?to={{newEmail}}', { tests: [status(200), ...tokenFromMail('verify', 'verifyToken')] }),
    r('Подтвердить почту по ссылке → 200', 'POST', '/auth/verify-email', { body: { token: '{{verifyToken}}' }, tests: [status(200), check('Сообщение о подтверждении', `${body}.message.includes('подтверждена')`)] }),
    r('Ссылка одноразовая: второй раз → 400', 'POST', '/auth/verify-email', { body: { token: '{{verifyToken}}' }, tests: [status(400)] }),
    r('Забыли пароль (несуществующая почта) → тот же ответ 200', 'POST', '/auth/forgot', { body: { email: 'nobody-here@mail.am' }, tests: [status(200)] }),
  ]],

  ['3. Пользователи (админ)', [
    r('Без токена → 401', 'GET', '/users', { tests: [status(401)] }),
    r('Студенту → 403', 'GET', '/users', { auth: 'student', tests: [status(403)] }),
    r('Список пользователей', 'GET', '/users?status=pending', { auth: 'admin', tests: [status(200), check('Новый аккаунт в списке ожидающих', `${body}.some(u => u.id == pm.collectionVariables.get('newUserId'))`)] }),
    r('Подтвердить под другой ролью (student) → 200', 'POST', '/users/{{newUserId}}/approve', { auth: 'admin', body: { role: 'student' }, tests: [status(200), check('Статус active', `${body}.status === 'active'`), check('Роль student', `${body}.role === 'student'`)] }),
    r('Подтвердить второй раз → 409', 'POST', '/users/{{newUserId}}/approve', { auth: 'admin', body: {}, tests: [status(409)] }),
    r('Письмо «Аккаунт подтверждён» в демо-почте', 'GET', '/dev/mail?to={{newEmail}}', { tests: [status(200), check('Есть письмо account', `${body}.some(m => m.kind === 'account')`)] }),
    r('Забыли пароль → письмо со ссылкой', 'POST', '/auth/forgot', { body: { email: '{{newEmail}}' }, tests: [status(200)] }),
    r('Достать ссылку сброса из демо-почты', 'GET', '/dev/mail?to={{newEmail}}', { tests: [status(200), ...tokenFromMail('reset', 'resetToken')] }),
    r('Новый пароль по ссылке → 200', 'POST', '/auth/reset', { body: { token: '{{resetToken}}', password: 'newpass1' }, tests: [status(200)] }),
    r('Вход с новым паролем → 200', 'POST', '/auth/login', { body: { email: '{{newEmail}}', password: 'newpass1' }, tests: [status(200), save('newToken', `${body}.token`)] }),
    r('Карточка пользователя', 'GET', '/users/{{newUserId}}', { auth: 'admin', tests: [status(200), check('Почта подтверждена', `!!${body}.email_verified_at`), check('Есть счётчики', `'tickets_count' in ${body}`)] }),
    r('Правка телефона', 'PATCH', '/users/{{newUserId}}', { auth: 'admin', body: { phone: '+374 99 000000' }, tests: [status(200), check('Телефон сохранён', `${body}.phone === '+374 99 000000'`)] }),
    r('Заблокировать', 'POST', '/users/{{newUserId}}/block', { auth: 'admin', body: { reason: 'Тест Postman' }, tests: [status(200), check('blocked', `${body}.status === 'blocked'`)] }),
    r('Заблокированный токен больше не работает → 401', 'GET', '/me', { auth: 'new', tests: [status(401)] }),
    r('Разблокировать', 'POST', '/users/{{newUserId}}/unblock', { auth: 'admin', tests: [status(200), check('active', `${body}.status === 'active'`)] }),
    r('Задать временный пароль', 'POST', '/users/{{newUserId}}/password', { auth: 'admin', body: { password: 'temp123' }, tests: [status(200)] }),
    r('Себя удалить нельзя → 403', 'DELETE', '/users/{{adminId}}', {
      auth: 'admin', pre: [`pm.sendRequest({ url: pm.collectionVariables.get('baseUrl') + '/me', header: { Authorization: 'Bearer ' + pm.collectionVariables.get('adminToken') } }, (e, res) => { ${save('adminId', 'res.json().id')} });`],
      tests: [status(403)],
    }),
  ]],

  ['4. Ивенты', [
    r('Публичная лента', 'GET', '/events', { tests: [status(200), check('Гость не видит ивенты «только студентам»', `${body}.every(e => !e.students_only)`), check('Без статистики', `${body}.every(e => !('registered_count' in e))`)] }),
    r('Теги для поиска', 'GET', '/events/tags', { tests: [status(200)] }),
    r('Студенту нельзя создавать ивенты → 403', 'POST', '/events', { auth: 'student', body: { title: 'Нельзя' }, tests: [status(403)] }),
    r('Организатор создаёт ивент → 201 черновик', 'POST', '/events', {
      auth: 'staff', body: { title: 'Postman: открытый день', about: 'Автотест', event_date: '2027-06-01', event_time: '18:00', place: 'Академия, зал 1', capacity: 2, tags: ['IT', 'postman'] },
      tests: [status(201), check('Статус draft', `${body}.status === 'draft'`), check('Это мой ивент', `${body}.is_mine === true`), save('eventId', `${body}.id`)],
    }),
    r('Без даты опубликовать нельзя → 400', 'POST', '/events', {
      auth: 'staff', body: { title: 'Без даты' },
      tests: [status(201), `pm.sendRequest({ url: pm.collectionVariables.get('baseUrl') + '/events/' + ${body}.id + '/publish', method: 'POST', header: { Authorization: 'Bearer ' + pm.collectionVariables.get('staffToken') } }, (e, res) => { pm.test('Публикация без даты → 400', () => pm.expect(res.code).to.eql(400)); pm.sendRequest({ url: pm.collectionVariables.get('baseUrl') + '/events/' + ${body}.id, method: 'DELETE', header: { Authorization: 'Bearer ' + pm.collectionVariables.get('staffToken') } }, () => {}); });`],
    }),
    r('Отправить на проверку → pending', 'POST', '/events/{{eventId}}/publish', { auth: 'staff', tests: [status(200), check('pending', `${body}.status === 'pending'`)] }),
    r('Черновик/проверка не видны гостю → 404', 'GET', '/events/{{eventId}}', { tests: [status(404)] }),
    r('Админ одобряет → published', 'POST', '/events/{{eventId}}/approve', { auth: 'admin', tests: [status(200), check('published', `${body}.status === 'published'`)] }),
    r('Преподаватель не может править чужой ивент → 403', 'PATCH', '/events/{{eventId}}', { auth: 'teacher', body: { title: 'Взлом' }, tests: [status(403)] }),
    r('Страница ивента для гостя', 'GET', '/events/{{eventId}}', { tests: [status(200), check('Нет вместимости и счётчиков', `!('capacity' in ${body}) && !('registered_count' in ${body})`)] }),
  ]],

  ['5. Билеты, проход, CRM', [
    r('Гость записывается → 201 + билет', 'POST', '/events/{{eventId}}/registrations', {
      pre: [save('guestEmail', "'guest' + Date.now() + '@mail.am'")],
      body: { first_name: 'Гость', last_name: 'Postman', email: '{{guestEmail}}' },
      tests: [status(201), check('Есть код билета', `/^EH-/.test(${body}.ticket.code)`), save('ticketCode', `${body}.ticket.code`)],
    }),
    r('Письмо-билет пришло в демо-почту', 'GET', '/dev/mail?to={{guestEmail}}', { tests: [status(200), check('Письмо ticket с кодом', `${body}.some(m => m.kind === 'ticket' && m.body.includes(pm.collectionVariables.get('ticketCode')))`)] }),
    r('Та же почта ещё раз → 200, код НЕ показываем', 'POST', '/events/{{eventId}}/registrations', {
      body: { first_name: 'Гость', last_name: 'Postman', email: '{{guestEmail}}' }, tests: [status(200), check('ticket = null', `${body}.ticket === null`)],
    }),
    r('Второй гость занимает последнее место', 'POST', '/events/{{eventId}}/registrations', { body: { first_name: 'Второй', last_name: 'Гость', email: 'second{{$timestamp}}@mail.am' }, tests: [status(201)] }),
    r('Мест нет → 409', 'POST', '/events/{{eventId}}/registrations', { body: { first_name: 'Третий', last_name: 'Гость', email: 'third{{$timestamp}}@mail.am' }, tests: [status(409), errorIs('Все места заняты')] }),
    r('Найти билет по коду и почте', 'GET', '/registrations/lookup?code={{ticketCode}}&email={{guestEmail}}', { tests: [status(200), check('Код совпадает', `${body}.code == pm.collectionVariables.get('ticketCode')`)] }),
    r('Чужая почта → 404', 'GET', '/registrations/lookup?code={{ticketCode}}&email=other@mail.am', { tests: [status(404)] }),
    r('Отзыв до ивента → 409', 'POST', '/feedback', { body: { code: '{{ticketCode}}', email: '{{guestEmail}}', rating: 5 }, tests: [status(409)] }),
    r('Проход: сканируем код → «Пускаем»', 'POST', '/check-in/scan', { auth: 'staff', body: { code: '{{ticketCode}}', event_id: '{{eventId}}' }, tests: [status(200), check('Пускаем', `${body}.message === 'Пускаем'`)] }),
    r('Тот же код второй раз → 409', 'POST', '/check-in/scan', { auth: 'staff', body: { code: '{{ticketCode}}', event_id: '{{eventId}}' }, tests: [status(409), errorIs('уже использован')] }),
    r('Участники ивента', 'GET', '/events/{{eventId}}/registrations', { auth: 'staff', tests: [status(200), check('2 участника', `${body}.length === 2`), save('regId', `${body}.find(x => x.code == pm.collectionVariables.get('ticketCode')).id`)] }),
    r('Статистика', 'GET', '/events/{{eventId}}/stats', { auth: 'staff', tests: [status(200), check('Пришёл 1', `${body}.checked_in === 1`), check('Явка 50%', `${body}.attendance_pct === 50`)] }),
    r('Лиды CRM: пришедший готов к передаче', 'GET', '/crm/leads', { auth: 'staff', tests: [status(200), check('Есть в ready', `${body}.ready.some(x => x.id == pm.collectionVariables.get('regId'))`)] }),
    r('Передать в CRM', 'POST', '/registrations/{{regId}}/crm', { auth: 'staff', tests: [status(200), check('crm_sent_at заполнен', `!!${body}.crm_sent_at`)] }),
    r('Удалить ивент с билетами нельзя → 409', 'DELETE', '/events/{{eventId}}', { auth: 'staff', tests: [status(409)] }),
  ]],

  ['6. Отзывы', [
    r('Отзыв после прохода → 201', 'POST', '/feedback', { body: { code: '{{ticketCode}}', email: '{{guestEmail}}', rating: 4, text: 'Postman: понравилось' }, tests: [status(201), save('feedbackId', `${body}.id`)] }),
    r('Второй отзыв на тот же билет → 409', 'POST', '/feedback', { body: { code: '{{ticketCode}}', email: '{{guestEmail}}', rating: 3 }, tests: [status(409)] }),
    r('Свой отзыв по билету', 'GET', '/feedback/by-ticket?code={{ticketCode}}&email={{guestEmail}}', { tests: [status(200), check('Оценка 4', `${body}.rating === 4`)] }),
    r('Исправить отзыв', 'PATCH', '/feedback/{{feedbackId}}', { body: { code: '{{ticketCode}}', email: '{{guestEmail}}', rating: 5 }, tests: [status(200), check('Оценка 5', `${body}.rating === 5`)] }),
    r('Оценка 9 → 400', 'PATCH', '/feedback/{{feedbackId}}', { body: { code: '{{ticketCode}}', email: '{{guestEmail}}', rating: 9 }, tests: [status(400), fieldError('rating')] }),
    r('Отзывы видит организатор', 'GET', '/feedback?event_id={{eventId}}', { auth: 'staff', tests: [status(200), check('1 отзыв, средняя 5', `${body}.count === 1 && ${body}.avg_rating === 5`)] }),
    r('Удалить отзыв может только админ (staff → 403)', 'DELETE', '/feedback/{{feedbackId}}', { auth: 'staff', tests: [status(403)] }),
    r('Админ удаляет отзыв → 204', 'DELETE', '/feedback/{{feedbackId}}', { auth: 'admin', tests: [status(204)] }),
  ]],

  ['7. Завершить и отменить ивент (письма)', [
    r('Напомнить всем → письма', 'POST', '/events/{{eventId}}/remind', { auth: 'staff', tests: [status(200), check('Отправлено 2', `${body}.mailed === 2`)] }),
    r('Отменить ивент → письма владельцам билетов', 'POST', '/events/{{eventId}}/cancel', { auth: 'staff', body: { reason: 'Postman: тест отмены' }, tests: [status(200), check('cancelled', `${body}.status === 'cancelled'`), check('Писем 2', `${body}.mailed === 2`)] }),
    r('Письмо об отмене в демо-почте', 'GET', '/dev/mail?to={{guestEmail}}', { tests: [status(200), check('Есть письмо cancel', `${body}.some(m => m.kind === 'cancel')`)] }),
    r('Отменённый править нельзя → 409', 'PATCH', '/events/{{eventId}}', { auth: 'staff', body: { title: 'x' }, tests: [status(409)] }),
    r('На отменённый записаться нельзя → 409', 'POST', '/events/{{eventId}}/registrations', { body: { first_name: 'Поздно', last_name: 'Гость', email: 'late{{$timestamp}}@mail.am' }, tests: [status(409)] }),
  ]],

  ['8. Преподаватель: свои занятия', [
    r('Создать занятие → kind = lesson по умолчанию', 'POST', '/events', { auth: 'teacher', body: { title: 'Postman: занятие', event_date: '2027-06-02', event_time: '10:00', place: 'Академия, ауд. 5' }, tests: [status(201), check('lesson', `${body}.kind === 'lesson'`), save('lessonId', `${body}.id`)] }),
    r('Отправить на проверку → всегда pending', 'POST', '/events/{{lessonId}}/publish', { auth: 'teacher', tests: [status(200), check('pending', `${body}.status === 'pending'`)] }),
    r('Видит только свои в кабинете', 'GET', '/events/manage', { auth: 'teacher', tests: [status(200), check('Все ивенты — мои', `${body}.every(e => e.is_mine)`)] }),
    r('Забрать с проверки → draft', 'POST', '/events/{{lessonId}}/withdraw', { auth: 'teacher', tests: [status(200), check('draft', `${body}.status === 'draft'`)] }),
    r('Удалить своё занятие → 204', 'DELETE', '/events/{{lessonId}}', { auth: 'teacher', tests: [status(204)] }),
  ]],

  ['9. Лента (посты и лайки)', [
    r('Организатор пишет пост → на модерацию', 'POST', '/posts', { auth: 'staff', body: { type: 'announcement', text: 'Postman: тестовый анонс' }, tests: [status(201), check('pending', `${body}.status === 'pending'`), save('postId', `${body}.id`)] }),
    r('В публичной ленте его нет', 'GET', '/posts', { tests: [status(200), check('Нет поста', `!${body}.some(p => p.id == pm.collectionVariables.get('postId'))`)] }),
    r('Админ одобряет пост', 'POST', '/posts/{{postId}}/approve', { auth: 'admin', tests: [status(200), check('published', `${body}.status === 'published'`)] }),
    r('Лайк без аккаунта → 401', 'POST', '/posts/{{postId}}/like', { tests: [status(401)] }),
    r('Студент лайкает → 201', 'POST', '/posts/{{postId}}/like', { auth: 'student', tests: [status(201)] }),
    r('Счётчик лайков = 1', 'GET', '/posts', { auth: 'student', tests: [status(200), check('likes = 1 и liked_by_me', `(p => p && p.likes === 1 && p.liked_by_me)(${body}.find(p => p.id == pm.collectionVariables.get('postId')))`)] }),
    r('Убрать лайк → 204', 'DELETE', '/posts/{{postId}}/like', { auth: 'student', tests: [status(204)] }),
    r('Закрепить (админ)', 'POST', '/posts/{{postId}}/pin', { auth: 'admin', tests: [status(200), check('pinned', `${body}.pinned === true`)] }),
    r('Удалить свой пост → 204', 'DELETE', '/posts/{{postId}}', { auth: 'staff', tests: [status(204)] }),
  ]],

  ['10. Чек-листы', [
    r('Создать чек-лист', 'POST', '/checklists', { auth: 'staff', body: { title: 'Postman: чек-лист' }, tests: [status(201), save('checklistId', `${body}.id`)] }),
    r('Добавить пункт', 'POST', '/checklists/{{checklistId}}/items', { auth: 'staff', body: { text: 'Проверить API' }, tests: [status(201), save('itemId', `${body}.id`)] }),
    r('Пустой пункт → 400', 'POST', '/checklists/{{checklistId}}/items', { auth: 'staff', body: { text: '' }, tests: [status(400), fieldError('text')] }),
    r('Отметить «готово»', 'PATCH', '/checklists/items/{{itemId}}', { auth: 'staff', body: { done: true }, tests: [status(200), check('done', `${body}.done === true`)] }),
    r('Прогресс 1 из 1', 'GET', '/checklists', { auth: 'staff', tests: [status(200), check('1/1', `(c => c.items_done === 1 && c.items_total === 1)(${body}.find(c => c.id == pm.collectionVariables.get('checklistId')))`)] }),
    r('Удалить чек-лист (пункты — каскадом)', 'DELETE', '/checklists/{{checklistId}}', { auth: 'staff', tests: [status(204)] }),
  ]],

  ['11. Шаблоны писем и настройки', [
    r('Три шаблона', 'GET', '/email-templates', { auth: 'staff', tests: [status(200), check('confirm, remind, after', `${body}.map(t => t.key).join() === 'confirm,remind,after'`)] }),
    r('Четвёртого письма нет → 404', 'GET', '/email-templates/spam', { auth: 'staff', tests: [status(404)] }),
    r('Тест себе → письмо в демо-почту', 'POST', '/email-templates/after/test', { auth: 'staff', tests: [status(200), check('Письмо на свою почту', `${body}.to === 'staff@picsart.academy'`)] }),
    r('Публичные настройки', 'GET', '/settings/public', { tests: [status(200), check('Есть brand', `!!${body}.brand`)] }),
    r('Все настройки — только админ (staff → 403)', 'GET', '/settings', { auth: 'staff', tests: [status(403)] }),
    r('Настройки админу', 'GET', '/settings', { auth: 'admin', tests: [status(200), save('defaultCapacity', `${body}.default_capacity`)] }),
    r('Изменить и вернуть вместимость по умолчанию', 'PATCH', '/settings', {
      auth: 'admin', body: { default_capacity: 77 },
      tests: [status(200), check('77', `${body}.default_capacity === 77`),
        `pm.sendRequest({ url: pm.collectionVariables.get('baseUrl') + '/settings', method: 'PATCH', header: { Authorization: 'Bearer ' + pm.collectionVariables.get('adminToken'), 'Content-Type': 'application/json' }, body: { mode: 'raw', raw: JSON.stringify({ default_capacity: Number(pm.collectionVariables.get('defaultCapacity')) }) } }, () => {});`],
    }),
  ]],

  ['12. Я (профиль) и админ-сводка', [
    r('Мой профиль', 'GET', '/me', { auth: 'student', tests: [status(200), check('anna@student.am', `${body}.email === 'anna@student.am'`)] }),
    r('Мои билеты', 'GET', '/me/tickets', { auth: 'student', tests: [status(200), check('Массив', `Array.isArray(${body})`)] }),
    r('Сменить почту через профиль нельзя (поле игнорируется)', 'PATCH', '/me', { auth: 'student', body: { phone: '+374 77 111111', email: 'evil@mail.am' }, tests: [status(200), check('Почта не изменилась', `${body}.email === 'anna@student.am'`)] }),
    r('Неверный текущий пароль → 400', 'PATCH', '/me/password', { auth: 'student', body: { current_password: 'wrong', new_password: 'whatever1' }, tests: [status(400), fieldError('current_password')] }),
    r('Обзор', 'GET', '/admin/overview', { auth: 'admin', tests: [status(200), check('Есть счётчики', `${body}.users > 0 && ${body}.events > 0`)] }),
    r('Модерация', 'GET', '/admin/moderation', { auth: 'admin', tests: [status(200), check('users, posts, events', `['users','posts','events'].every(k => Array.isArray(${body}[k]))`)] }),
    r('Журнал действий', 'GET', '/admin/audit-log?limit=5', { auth: 'admin', tests: [status(200), check('5 записей', `${body}.length === 5`)] }),
    r('Удалить тестовый аккаунт → 204', 'DELETE', '/users/{{newUserId}}', { auth: 'admin', tests: [status(204)] }),
  ]],
]

// ---------- Сборка в формат Postman Collection v2.1 ----------
const toItem = req => {
  const url = '{{baseUrl}}' + req.path
  const [raw, query] = url.split('?')
  const item = {
    name: req.name,
    request: {
      method: req.method,
      header: req.body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
      url: {
        raw: url,
        host: ['{{baseUrl}}'],
        path: raw.replace('{{baseUrl}}/', '').split('/'),
        ...(query && { query: query.split('&').map(p => { const [key, value = ''] = p.split('='); return { key, value } }) }),
      },
      auth: req.auth ? { type: 'bearer', bearer: [{ key: 'token', value: `{{${req.auth}Token}}`, type: 'string' }] } : { type: 'noauth' },
      ...(req.body && { body: { mode: 'raw', raw: JSON.stringify(req.body, null, 2).replace(/"\{\{eventId\}\}"/g, '{{eventId}}'), options: { raw: { language: 'json' } } } }),
    },
    event: [],
  }
  if (req.pre) item.event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: req.pre } })
  if (req.tests) item.event.push({ listen: 'test', script: { type: 'text/javascript', exec: req.tests.filter(t => typeof t === 'string') } })
  return item
}

const collection = {
  info: {
    name: 'Event Hub API — автотесты',
    description: 'Автотесты Event Hub. Запускать целиком, по порядку (Run collection). Нужны npm run db:up и npm run dev в папке backend. Собрано из tests/build-postman.mjs — правьте тот файл и выполняйте npm run test:build.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [{ key: 'baseUrl', value: 'http://localhost:4000/api' }],
  item: folders.map(([name, items]) => ({ name, item: items.map(toItem) })),
}

const out = new URL('./event-hub.postman_collection.json', import.meta.url)
writeFileSync(out, JSON.stringify(collection, null, 2) + '\n')
const count = folders.reduce((n, [, items]) => n + items.length, 0)
console.log(`✓ Коллекция собрана: ${count} запросов в ${folders.length} папках → tests/event-hub.postman_collection.json`)
