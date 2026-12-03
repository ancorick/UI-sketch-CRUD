// Живые экраны веб-версии (папка src/live), демо-почта, сброс пароля и подтверждение почты,
// а также новые сообщения сервера. Фразы с подстановками — в patterns.js (раздел «демо-почта»).
export default {
  // ---------- общие кнопки и подписи живых экранов ----------
  'Обновить': 'Refresh', 'Дальше': 'Next', 'Тест': 'Test', 'Стоп': 'Stop', 'Пост': 'Post', 'Чек-лист': 'Checklist', 'Подтвердить': 'Approve',
  'Напомнить': 'Remind', 'Завершить': 'Complete', 'Проверить': 'Check', 'Аннулировать': 'Void', 'Комментарий': 'Comment', 'Ведёт': 'Host',
  'К списку': 'Back to list', '← К списку': '← Back to list', '← Все ивенты': '← All events', '← Профиль': '← Profile', '← Ко входу': '← Back to sign in',
  '← Люди': '← People', '← Посты': '← Posts', '← Чек-листы': '← Checklists', 'В профиль': 'To profile', 'Без названия': 'Untitled',
  'Данные из базы (GET /api/me)': 'Data from the database (GET /api/me)',
  'Организатор или админ': 'Organizer or admin', 'Преподаватель, организатор или админ': 'Teacher, organizer or admin', 'Любой вошедший пользователь': 'Any signed-in user',
  'Раздел доступен:': 'This section is for:', '. Тестовый вход:': '. Test sign-in:', 'Нет доступа': 'No access',

  // ---------- аккаунт: вход, регистрация, профиль ----------
  'Аккаунт удалён': 'Account deleted', 'Последний вход': 'Last sign-in', '✓ Почта подтверждена': '✓ Email confirmed', 'Почта не подтверждена': 'Email not confirmed',
  'Почта подтверждена': 'Email confirmed', 'Подтверждена': 'Confirmed',
  'Подтвердите почту: письмо со ссылкой приходит в «Почту (демо)». Пока это ничего не ограничивает.': 'Confirm your email: the email with the link arrives in “Mail (demo)”. For now this does not restrict anything.',
  'Отправить письмо ещё раз': 'Send the email again', '✉ Открыть почту': '✉ Open mail', '✉ Открыть письмо в «Почте (демо)»': '✉ Open the email in “Mail (demo)”',
  'Заявка ждёт решения админа: войдите как': 'The request is waiting for an admin decision: sign in as', '/ 123456 → «Модерация».': '/ 123456 → “Moderation”.',

  // ---------- забыли пароль, новый пароль, подтверждение почты ----------
  'Сброс пароля': 'Password reset', 'Сохранить пароль': 'Save password', 'Задать новый пароль': 'Set a new password', 'Подтвердить почту': 'Confirm email',
  'Подтвердите почту': 'Confirm your email', 'Подтверждение почты': 'Email confirmation', 'Новый пароль (ссылка из письма)': 'New password (link from the email)',
  'Пришлём ссылку для сброса. Письма пока приходят не на настоящую почту, а в «Почту (демо)» на этом сайте.': 'We will send a reset link. For now emails do not go to a real mailbox but to “Mail (demo)” on this site.',
  'Откройте ссылку из письма': 'Open the link from the email', 'Сначала запросите сброс на экране «Забыли пароль».': 'First request a reset on the “Forgot password” screen.',
  'Запросить новую ссылку': 'Request a new link', 'Письмо «Подтвердите почту» приходит после регистрации.': 'The “Confirm your email” email arrives after sign-up.',
  '…получен': '…received', 'Ссылка недействительна': 'Invalid link', 'Ссылка устарела': 'Link expired', 'Войдите с новым паролем.': 'Sign in with the new password.',
  'Письмо со ссылкой приходит в «Почту (демо)». Ссылка одноразовая и живёт 1 час.': 'The email with the link arrives in “Mail (demo)”. The link works once and lives for 1 hour.',
  'Ссылка одноразовая и живёт 1 час. Запросите новую.': 'The link works once and lives for 1 hour. Request a new one.',
  'Отправьте письмо ещё раз из профиля.': 'Send the email again from your profile.', 'david@mail.am подтверждена.': 'david@mail.am is confirmed.',
  'Ответ одинаковый, есть такая почта или нет — чтобы нельзя было проверить, кто зарегистрирован. Письмо со ссылкой #/reset/<токен> приходит в «Почту (демо)».': 'The answer is the same whether the email exists or not, so nobody can check who is registered. The email with the #/reset/<token> link arrives in “Mail (demo)”.',
  'Токен одноразовый, живёт 1 час. В базе хранится только его SHA-256 (таблица auth_tokens).': 'The token works once and lives for 1 hour. The database stores only its SHA-256 (table auth_tokens).',
  'POST /api/me/verify-email (отправить ещё раз)': 'POST /api/me/verify-email (send again)', 'POST /api/auth/register (если «Создать аккаунт»)': 'POST /api/auth/register (if “Create account”)',
  'POST /api/events/:id/publish → на проверку': 'POST /api/events/:id/publish → to review',
  'Письмо «Подтвердите почту» уходит после регистрации. Пока подтверждение ничего не ограничивает — открытый вопрос.': 'The “Confirm your email” email is sent after sign-up. For now confirmation does not restrict anything — an open question.',

  // ---------- демо-почта ----------
  'Почта (демо)': 'Mail (demo)', '✉ Почта (демо)': '✉ Mail (demo)', '✉ Моя почта (демо)': '✉ My mail (demo)', 'Писем нет': 'No emails', 'Чья почта': 'Whose mailbox',
  'Пусто — все письма': 'Empty — all emails', 'Ящик очищен': 'Mailbox cleared', 'Очистить ящик': 'Clear mailbox', 'Открыть билет с QR': 'Open ticket with QR', 'Оставить отзыв': 'Leave a review',
  'Письма не уходят на настоящую почту: сервер кладёт их в таблицу': 'Emails do not go to a real mailbox: the server puts them into the table',
  ', а мы показываем их здесь. Это инструмент разработки — ящик открыт без входа.': ', and we show them here. This is a developer tool — the mailbox is open without signing in.',
  ', а сайт показывает их здесь. Инструмент разработки, как Mailpit.': ', and the site shows them here. A developer tool, like Mailpit.',
  'Запишитесь на ивент, зарегистрируйтесь или нажмите «Забыли пароль» — письмо появится здесь.': 'Register for an event, sign up or press “Forgot password” — the email will appear here.',
  'Настоящей отправки писем нет: сервер пишет их в таблицу mail_outbox, а сайт показывает здесь (как Mailpit). Ящик открыт без входа — на настоящем сервере DEMO_MAILBOX=false.': 'There is no real email sending: the server writes emails into the mail_outbox table and the site shows them here (like Mailpit). The mailbox is open without signing in — on a real server DEMO_MAILBOX=false.',
  '· только что': '· just now', 'Код билета': 'Ticket code', 'Когда': 'When', 'Где': 'Where', 'Причина': 'Reason', 'Ещё раз': 'Again', 'дата уточняется': 'date to be announced',
  'Если это были не вы — просто ничего не делайте.': 'If it was not you, just do nothing.', 'Билеты на ивенты можно брать и без аккаунта.': 'You can get event tickets without an account too.',
  'Аккаунт подтверждён': 'Account approved', 'Удалённый пользователь': 'Deleted user', 'Удалённый': 'Deleted', 'пользователь': 'user',

  // ---------- публичные экраны ----------
  'Ивент не выбран': 'No event selected', 'Откройте ивент из ленты.': 'Open an event from the feed.', 'Описание появится позже.': 'The description will appear later.',
  'Описание скоро появится.': 'The description will appear soon.', 'Ивент прошёл': 'The event is over', 'Лайк убран': 'Like removed', 'Лайк поставлен': 'Liked', 'Отзыв обновлён': 'Review updated',
  'Билет': 'Ticket', 'Билет · Event Hub': 'Ticket · Event Hub', 'Билет всегда приходит на почту. Найти его можно по коду и почте.': 'The ticket always arrives by email. You can find it by code and email.',
  'Код есть в письме под QR.': 'The code is in the email under the QR.', 'Проверьте код и почту.': 'Check the code and email.', 'Подробности пришли письмом.': 'Details were sent by email.',
  'Билет аннулирован.': 'The ticket was voided.', 'Ввести другой код': 'Enter another code',
  'Ссылка на отзыв приходит в письме «после ивента». Или введите код билета и почту.': 'The review link arrives in the “after the event” email. Or enter the ticket code and email.',
  'Отзыв видят только организаторы. Изменить его можно в любой момент.': 'Only organizers see the review. You can change it at any time.',
  'Здесь все ваши ивенты, включая черновики и те, что на проверке у админа. Нажмите на карточку, чтобы открыть и редактировать.': 'Here are all your events, including drafts and the ones in admin review. Click a card to open and edit it.',

  // ---------- организатор и преподаватель ----------
  'Пост удалён': 'Post deleted', 'Забрали с проверки: снова черновик': 'Withdrawn from review: a draft again', 'Одобрено и опубликовано': 'Approved and published',
  'Скрыт: снова черновик': 'Hidden: a draft again', 'Копия создана (черновик)': 'Copy created (draft)', 'Вернуть на доработку': 'Return for revision',
  'Что исправить (увидит автор)': 'What to fix (the author will see it)', 'Возвращено автору черновиком': 'Returned to the author as a draft', 'Удалить ивент?': 'Delete the event?',
  'Ивент удалён': 'Event deleted', 'Черновик создан': 'Draft created', 'Пусто = по умолчанию из настроек': 'Empty = default from settings', 'Спрашивать телефон': 'Ask for phone',
  'Спрашивать «откуда узнали»': 'Ask “how did you hear about us”', 'Админ публикует сразу.': 'An admin publishes right away.', 'Публикация — через проверку админа.': 'Publishing goes through admin review.',
  '% явка': '% turnout', 'Мест всего': 'Total seats', 'Отзывов': 'Reviews', 'Средняя оценка': 'Average rating', 'Аннулировано билетов': 'Tickets voided', 'Ивентов пока нет.': 'No events yet.',
  'Список — ваши ивенты (у организатора и админа — все).': 'The list shows your events (organizers and admins see all).', '· откуда:': '· source:', 'Отметка снята': 'Check-in undone',
  'Отправлено на модерацию': 'Sent to moderation', 'Отправить на модерацию': 'Send to moderation', 'Отзыв удалён': 'Review deleted', 'Чек-лист создан': 'Checklist created',
  'Чек-листов нет': 'No checklists', 'Чек-лист не выбран': 'No checklist selected', 'Снова в работе': 'Back in progress', 'Пункт удалён': 'Item deleted', 'Пунктов нет': 'No items',
  'Пункт добавлен': 'Item added', 'Чек-лист удалён': 'Checklist deleted', '↩ Админ вернул на доработку:': '↩ Admin returned for revision:',
  'После правки опубликованный ивент снова уйдёт на проверку админу.': 'After editing, a published event goes back to admin review.', 'Ивент отменён — править нельзя.': 'The event is cancelled — it cannot be edited.',
  'Камеры в демо нет: введите код билета из письма (например, из «Почты (демо)»).': 'There is no camera in the demo: enter the ticket code from the email (for example, from “Mail (demo)”).',
  'Три письма, которые уходят гостю. Правь текст — новые письма в «Почте (демо)» придут уже с ним.': 'Three emails that go to a guest. Edit the text — new emails in “Mail (demo)” will use it.',
  'Пост уйдёт на модерацию, если это включено в настройках. Админ публикует сразу.': 'The post goes to moderation if that is enabled in settings. An admin publishes right away.',
  'Создай первый: например, «Выпускной».': 'Create the first one: for example, “Graduation”.', 'Пришёл': 'Came', 'Передан в CRM': 'Sent to CRM', 'Исправьте и отправьте снова.': 'Fix it and submit again.',

  // ---------- админка ----------
  'Сколько показать': 'How many to show', 'Причина (её увидит автор)': 'Reason (the author will see it)', 'Себя удалить нельзя': 'You cannot delete yourself',
  'Админа удалить нельзя — сначала смените ему роль': 'An admin cannot be deleted — change their role first', 'Пользователь не выбран': 'No user selected', 'Билетов': 'Tickets', 'Постов': 'Posts',
  'Себе роль сменить нельзя': 'You cannot change your own role', 'Откреплено': 'Unpinned', 'Скрыт из ленты': 'Hidden from the feed', 'Возвращён в ленту': 'Returned to the feed',
  'Гость может записаться без аккаунта': 'A guest can register without an account', 'Только имя и почта': 'Name and email only',
  'Иначе обычные аккаунты сразу активны (преподаватель и организатор — всегда через админа)': 'Otherwise regular accounts are active right away (teacher and organizer always go through an admin)',
  'Ивенты преподавателей — всегда через проверку': 'Teachers’ events always go through review', 'Никого не нашли.': 'No one found.',

  // ---------- счётчики и подписи, к которым React дописывает число или дату отдельным узлом ----------
  'Найдено:': 'Found:', 'Писем:': 'Emails:', 'Отзывов:': 'Reviews:', '· средняя оценка:': '· average rating:', '· пришёл': '· came', '· передан': '· sent', '· создан': '· created',
  'Опубликовать можно, когда есть название, дата и место.': 'You can publish once there is a title, a date and a place.', 'дата не задана': 'no date set',

  // ---------- тестовые данные из seed.js, которых нет в мок-данных скетча ----------
  'Карьерный вечер (черновик)': 'Career evening (draft)', 'академия': 'academy', 'откуда': 'source',
  'Открыта запись на закрытую встречу про смену направления. Мест мало, записывайтесь заранее.': 'Registration is open for the closed meeting about changing track. Few seats left, sign up early.',

  // ---------- шапка ----------
  'Скетч': 'Sketch', 'Открыть панель': 'Open panel', 'Вы вошли (настоящий вход)': 'You are signed in (real sign-in)',

  // ---------- сообщения сервера ----------
  'Действие недоступно': 'Action unavailable', 'Ссылка недействительна или устарела. Запросите новую': 'The link is invalid or expired. Request a new one',
  'Если такая почта зарегистрирована, мы отправили на неё ссылку для сброса пароля': 'If this email is registered, we have sent a password reset link to it',
  'Пароль изменён. Войдите с новым паролем': 'Password changed. Sign in with the new password', 'Напоминать можно только об опубликованном ивенте': 'You can send reminders only for a published event',
  'Некому напоминать: билетов нет': 'No one to remind: there are no tickets', 'Отклонено модератором': 'Rejected by a moderator', 'Демо-почта выключена (DEMO_MAILBOX=false)': 'Demo mail is turned off (DEMO_MAILBOX=false)',
  'Письмо не найдено': 'Email not found',
  // подписи к числу: «Напоминание отправлено: 4» переводит общий шаблон «Подпись: N» из patterns.js
  'Ивент отменён. Писем отправлено': 'Event cancelled. Emails sent', 'Ивент завершён. Писем «после ивента»': 'Event completed. “After the event” emails',
  'Напоминание отправлено': 'Reminder sent', 'Передано в CRM': 'Sent to CRM', 'Почта уже подтверждена': 'The email is already confirmed', 'Заявка на аккаунт отклонена': 'The account application was rejected',
}
