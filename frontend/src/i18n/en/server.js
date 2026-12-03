// Сообщения сервера (backend): ошибки, подтверждения, подсказки проверки полей.
// Сервер отвечает по-русски; фронтенд показывает их на странице, поэтому переводчик переводит и их.
export default {
  // ---------- общие ----------
  'Нужно войти в аккаунт': 'You need to sign in', 'Недостаточно прав': 'You do not have permission', 'Не найдено': 'Not found', 'Неверный запрос': 'Bad request',
  'Проверьте поля формы': 'Check the form fields', 'Внутренняя ошибка сервера': 'Internal server error', 'Тело запроса — невалидный JSON': 'The request body is not valid JSON',
  'Неверный формат данных': 'Invalid data format', 'Такая запись уже существует': 'Such a record already exists',
  'Связанная запись не найдена, или на эту запись ссылаются другие': 'The linked record was not found, or other records refer to this one',
  'Нечего обновлять: не передано ни одного поля': 'Nothing to update: no fields were sent', 'Нет связи с API. Запущен ли бэкенд? (папка backend → npm run dev)': 'No connection to the API. Is the backend running? (backend folder → npm run dev)',
  'API не отвечает. Запущен ли бэкенд? (папка backend → npm run dev)': 'The API is not responding. Is the backend running? (backend folder → npm run dev)', '✕ API не отвечает — запустите backend': '✕ API is not responding — start the backend', '… проверяю API': '… checking the API',
  'Нет связи': 'No connection',

  // ---------- вход и аккаунты ----------
  'Неверная почта или пароль': 'Wrong email or password', 'Аккаунт ждёт подтверждения администратора': 'The account is awaiting administrator approval',
  'Аккаунт заблокирован. Напишите организаторам Академии': 'The account is blocked. Contact the Academy organizers', 'Заявка на аккаунт отклонена': 'The account application was rejected',
  'Аккаунт недоступен, войдите снова': 'The account is unavailable, sign in again', 'Сессия истекла, войдите снова': 'The session has expired, sign in again',
  'Заголовок Authorization должен быть вида «Bearer <токен>»': 'The Authorization header must look like “Bearer <token>”', 'Эта почта уже зарегистрирована': 'This email is already registered',
  'Пароль изменён': 'Password changed', 'Временный пароль установлен': 'Temporary password set', 'Текущий пароль не подходит': 'The current password is incorrect',
  'Пароль не подходит': 'The password is incorrect', 'Вы последний админ. Сначала назначьте другого админа': 'You are the last admin. Assign another admin first',
  'Админа удалить нельзя: сначала смените ему роль': 'An admin cannot be deleted: change their role first', 'Это действие нельзя применить к своему аккаунту': 'This action cannot be applied to your own account',
  'Пользователь не найден': 'User not found', 'Подтвердить можно только аккаунт, который ждёт подтверждения': 'Only an account that is awaiting approval can be approved',
  'Отклонить можно только аккаунт, который ждёт подтверждения': 'Only an account that is awaiting approval can be rejected', 'Заблокировать можно только активный или ожидающий аккаунт': 'Only an active or pending account can be blocked',
  'Разблокировать можно только заблокированный или отклонённый аккаунт': 'Only a blocked or rejected account can be unblocked', 'Подтвердить как «': 'Approve as «', 'Укажите телефон': 'Enter a phone number',

  // ---------- проверка полей ----------
  'Обязательное поле': 'Required field', 'Ожидается строка': 'A string is expected', 'Нужна почта вида name@mail.am': 'An email like name@mail.am is required', 'Нужно целое число': 'An integer is required',
  'Ожидается true или false': 'true or false is expected', 'Дата в формате ГГГГ-ММ-ДД': 'Date in the format YYYY-MM-DD', 'Время в формате ЧЧ:ММ': 'Time in the format HH:MM',
  'Не больше 20 значений': 'No more than 20 values', 'Каждое значение — до 40 символов': 'Each value is up to 40 characters', 'что не так': 'what is wrong',

  // ---------- ивенты ----------
  'Ивент не найден': 'Event not found', 'Отменённый ивент нельзя редактировать': 'A cancelled event cannot be edited', 'Это не ваш ивент': 'This is not your event',
  'Это не ваш ивент: править его может автор, организатор или админ': 'This is not your event: only the author, an organizer or an admin can edit it', 'Этот ивент только для студентов': 'This event is for students only',
  'Регистрация на этот ивент закрыта': 'Registration for this event is closed', 'Все места заняты': 'All seats are taken', 'Чтобы опубликовать ивент, нужны название, дата и место': 'To publish an event, a title, a date and a place are required',
  'На ивент есть регистрации — удалить нельзя, только отменить': 'The event has registrations — it cannot be deleted, only cancelled', 'На ивент уже есть регистрации — используйте «Отменить ивент»': 'The event already has registrations — use “Cancel event”',
  'Отправлено на проверку админу': 'Submitted to admin for review', 'Опубликовано': 'Published', 'Отправить можно только черновик': 'Only a draft can be submitted', 'Забрать с проверки можно только ивент на проверке': 'Only an event that is in review can be withdrawn',
  'Одобрить можно только ивент на проверке': 'Only an event that is in review can be approved', 'Отклонить можно только ивент на проверке': 'Only an event that is in review can be rejected', 'Скрыть можно только опубликованный ивент': 'Only a published event can be hidden',
  'Отменить можно только опубликованный ивент': 'Only a published event can be cancelled', 'Завершить можно только опубликованный ивент': 'Only a published event can be completed',

  // ---------- билеты, отзывы ----------
  'Билет не найден': 'Ticket not found', 'Билет не найден. Проверьте код и почту': 'Ticket not found. Check the code and email', 'Билет аннулирован': 'Ticket voided', 'Эта почта уже записана на ивент': 'This email is already registered for the event',
  'Нельзя отметить: билета нет, он отменён или уже отмечен': 'Cannot check in: there is no ticket, it is voided or already checked in', 'В CRM передаём только пришедших и ещё не переданных': 'We send to CRM only attendees who came and were not sent yet',
  'Некого передавать': 'No one to send', 'Пускаем': 'Let in', 'Аннулировать можно только действующий билет': 'Only a valid ticket can be voided', 'Сейчас записаться можно только с аккаунтом': 'Right now you can register only with an account',
  'Отзыв можно оставить после ивента': 'You can leave a review after the event', 'Отзыв не найден': 'Review not found', 'Отзыва по этому билету ещё нет': 'There is no review for this ticket yet',
  'Отзыв по этому билету уже есть — его можно отредактировать': 'A review for this ticket already exists — you can edit it',

  // ---------- посты, письма, чек-листы ----------
  'Пост не найден': 'Post not found', 'Можно править только свои посты': 'You can edit only your own posts', 'Можно удалять только свои посты': 'You can delete only your own posts',
  'Одобрить можно только пост на модерации': 'Only a post that is awaiting moderation can be approved', 'Отклонить можно только пост на модерации': 'Only a post that is awaiting moderation can be rejected',
  'Скрыть можно только опубликованный пост': 'Only a published post can be hidden', 'Вернуть можно только скрытый пост': 'Only a hidden post can be restored', 'Закрепить можно только опубликованный пост': 'Only a published post can be pinned',
  'Чек-лист не найден': 'Checklist not found', 'Пункт не найден': 'Item not found', 'Демо: реальной отправки нет, вот как выглядело бы письмо': 'Demo: nothing is actually sent, this is how the email would look',

  // ---------- подтверждения живых экранов ----------
  'Подтверждено': 'Approved', 'Отклонено': 'Rejected', 'Заблокирован': 'Blocked', 'Разблокирован': 'Unblocked', 'Подтверждён': 'Approved', 'Отклонён': 'Rejected', 'Удалён': 'Deleted',
  'Вы вошли как': 'You signed in as',
}
