// Тестовые данные (mock.js и seed): названия ивентов, места, теги, посты, чек-листы, письма — и подписи, которые к ним привязаны.
export default {
  // ---------- ивенты ----------
  'Как попасть в IT без диплома': 'How to get into IT without a degree',
  'Ночь профессий: 6 профессий за вечер': 'Career Night: 6 careers in one evening',
  'День открытых дверей': 'Open House',
  'Закрытая встреча: смена направления': 'Closed meeting: changing track',
  'Воркшоп: новая ветка в твоей сфере': 'Workshop: a new branch in your field',
  'Открытый день: осень': 'Open Day: Autumn',
  'Карьерный вечер': 'Career evening',
  'Мастер-класс: портфолио с нуля': 'Workshop: portfolio from scratch',
  'Хакатон выходного дня': 'Weekend hackathon',
  'Разбор домашних работ: UX-кейсы': 'Homework review: UX cases',
  'Консультация перед экзаменом по Figma': 'Consultation before the Figma exam',
  'Занятие: основы прототипирования': 'Lesson: prototyping basics',
  'Занятие: основы прототипирования (обновлено)': 'Lesson: prototyping basics (updated)',

  // ---------- места ----------
  'Ереван, Tumo Center': 'Yerevan, Tumo Center', 'Ереван, ул. Абовяна 12': 'Yerevan, 12 Abovyan St', 'Академия, зал 1': 'Academy, Hall 1',
  'Академия, зал 2': 'Academy, Hall 2', 'Академия, зал 3': 'Academy, Hall 3', 'Академия, лаб. 4': 'Academy, Lab 4', 'Академия, ауд. 5': 'Academy, Room 5',

  // ---------- теги ----------
  'открытый день': 'open day', 'смена направления': 'changing track', 'новая профессия': 'new profession', 'первая работа': 'first job',

  // ---------- роли, подписанные вместе с почтой ----------
  'Студент (anna@student.am)': 'Student (anna@student.am)', 'Админ (admin@picsart.academy)': 'Admin (admin@picsart.academy)',
  'Организатор (staff@picsart.academy)': 'Organizer (staff@picsart.academy)', 'Преподаватель (teacher@picsart.academy)': 'Teacher (teacher@picsart.academy)',
  'Гость (david@mail.am)': 'Guest (david@mail.am)', 'Преподаватель (★ свои)': 'Teacher (★ own)', 'Только студентам (403)': 'Students only (403)',

  // ---------- посты ленты и отзывы ----------
  'Выпускница, спикер': 'Alumna, speaker', 'Отдел студенческой жизни': 'Student Life Office', 'СРОЧНО!!! ВСЕ СЮДА!!!': 'URGENT!!! EVERYONE HERE!!!',
  'Старый совет про летний набор.': 'Old tip about summer admission.', 'Хотелось бы больше практики': 'I would like more practice',
  'Очень понятно рассказали про профессии': 'The professions were explained very clearly', 'Спикер заболел, перенесём на весну': 'The speaker is ill, we will move it to spring',
  'Открыта запись на закрытую встречу про смену направления. Мест мало.': 'Registration is open for the closed meeting about changing track. Few seats left.',
  'Не знаешь, с чего начать? Открой поиск и введи, что тебе интересно: «IT», «онлайн», «бесплатно».': 'Not sure where to start? Open search and type what interests you: “IT”, “online”, “free”.',
  'Ждём всех на Дне открытых дверей! Покажем аудитории и познакомим с преподавателями.': 'We are expecting everyone at the Open House! We will show the classrooms and introduce the teachers.',
  'Открытый день прошёл. Спасибо всем, кто пришёл и задавал вопросы!': 'Open day is over. Thank you to everyone who came and asked questions!',
  'Три года назад я не знала, что такое UX. Сейчас работаю дизайнером продукта. Расскажу, как к этому пришла.': 'Three years ago I did not know what UX was. Now I work as a product designer. I will tell you how I got there.',
  'Спасибо, Давид!': 'Thank you, David!', 'Спасибо, друг!': 'Thank you, friend!',
  'Рассылка спама в комментариях': 'Spamming in comments',

  // ---------- чек-листы ----------
  'Утвердить дату выпускного': 'Confirm the graduation date', 'Забронировать зал': 'Book a hall', 'Собрать список выпускников': 'Compile the list of graduates',
  'Отправить приглашения': 'Send invitations', 'Найти фотографа': 'Find a photographer', 'Согласовать дату визита': 'Agree on the visit date',
  'Составить список гостей': 'Compile the guest list', 'Подготовить маршрут по академии': 'Plan the route around the academy', 'Отправить follow-up': 'Send a follow-up',
  'Подготовить программу вечера': 'Prepare the evening programme', 'Заказать дипломы': 'Order diplomas', 'Составить список гостей и партнёров': 'Compile the list of guests and partners',
  'Назначить встречающего': 'Assign a host', 'Подготовить презентацию Академии': 'Prepare the Academy presentation', 'Отправить follow-up после визита': 'Send a follow-up after the visit',
  'Подготовить маршрут по академии': 'Plan the route around the academy', 'Согласовать дату визита': 'Agree on the visit date', 'Утвердить дату': 'Confirm the date',
  'Чек-лист подготовки': 'Preparation checklist', 'Визиты гостей и партнёров': 'Guest and partner visits', 'Выпускной': 'Graduation',

  // ---------- подписи компонентов галереи ----------
  'замедление / ускорение': 'decelerate / accelerate', 'Наведи мышь и подвигай': 'Hover and move the mouse', 'Второстепенная (ghost)': 'Secondary (ghost)',
  'Картинка-заглушка и QR': 'Placeholder image and QR', 'Найти экран или /api/…': 'Find a screen or /api/…', 'Выбрал «Преподаватель»': 'Chose “Teacher”',
  'Создан → сразу активен': 'Created → active immediately', 'Отправлено на проверку': 'Submitted for review', 'Создать первое занятие': 'Create your first lesson',
  'Поля формы регистрации': 'Registration form fields', '🌐 Открыть веб-версию →': '🌐 Open web version →', 'Имя: обязательное поле': 'First name: required field',
  'Удалить пользователя?': 'Delete user?', 'Удалить пост из ленты?': 'Remove the post from the feed?', 'Что-то сломалось у нас': 'Something broke on our side',
  'Нужно войти в аккаунт': 'You need to sign in', 'Поставь оценку от 1 до 5': 'Give a rating from 1 to 5', 'Укажи место или «Онлайн»': 'Enter a place or “Online”',
  'Ереван, Tumo Center, зал': 'Yerevan, Tumo Center, hall',

  // ---------- подписи-счётчики (после «:» или в скобках приходит число) ----------
  'Все ближайшие': 'All upcoming', 'Найдено': 'Found', 'Постов на модерации': 'Posts awaiting moderation', 'Ивентов на модерации': 'Events awaiting moderation',
  'Аккаунтов ждут подтверждения': 'Accounts awaiting approval', 'Заблокированных аккаунтов': 'Blocked accounts', 'Черновиков ивентов': 'Draft events',
  'Опубликовано без описания': 'Published without a description', 'Готово': 'Done', 'Записались': 'Registered',
  'Спам': 'Spam', 'Спикер заболел': 'The speaker is ill', 'Добавьте описание: что будет на мастер-классе и что взять с собой': 'Add a description: what will happen at the workshop and what to bring',
}
