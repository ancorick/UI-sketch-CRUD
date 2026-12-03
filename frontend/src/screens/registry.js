// =====================================================================
//  КАРТА ЭКРАНОВ. Одна запись = один экран скетча.
//    id       — адрес (#/id/вариант)
//    group    — раздел в меню слева
//    area     — какая шапка и нижнее меню: public | staff | admin | none
//    nav      — какой пункт меню подсвечен
//    viewer   — кто смотрит: guest | user | student | staff | admin
//    viewerByVariant — кто смотрит в конкретном состоянии ({ student: 'student' })
//    width    — ширина контента на десктопе: wide | mid | narrow
//    api      — какие запросы делает экран: [CRUD-буква, 'МЕТОД /путь']
//    variants — состояния экрана: [ключ, подпись]. Первый — по умолчанию.
//    notes    — правила и решения, которые важно не забыть
// =====================================================================
import { createElement } from 'react'
import * as P from './public'
import * as S from './staff'
import * as A from './admin'
import * as Sys from './system'
import { Gallery } from './gallery'
// Живые версии экранов (веб-версия, данные из API). В карте скетча показываются макеты выше.
import * as LP from '../live/public'
import * as LA from '../live/account'
import * as LS from '../live/staff'
import * as LAd from '../live/admin'

const LiveRegister = props => createElement(LP.LiveEvent, { ...props, openRegister: true }) // #/register/12 — страница ивента с открытой записью
const LiveTeacherEvents = () => createElement(LS.LiveManageEvents, { mode: 'teacher' })
const LiveAdminEvents = () => createElement(LS.LiveManageEvents, { mode: 'admin' })

const LIST_STATES = [['loading', 'Загрузка'], ['empty', 'Пусто'], ['error', 'Ошибка']]

export const GROUPS = ['Компоненты', 'Гость и студент', 'Аккаунт', 'Преподаватель', 'Организатор', 'Админ', 'Системные']

export const SCREENS = [
  // ---------- Компоненты ----------
  {
    id: 'gallery', group: 'Компоненты', title: 'Все компоненты', area: 'none', width: 'wide', component: Gallery,
    variants: [['all', 'Все'], ['buttons', 'Кнопки'], ['forms', 'Формы'], ['display', 'Отображение'], ['feedback', 'Состояния'], ['nav', 'Навигация'], ['domain', 'Event Hub'], ['tokens', 'Дизайн-токены'], ['motion', 'Движение']],
    notes: 'Каждый базовый компонент во всех состояниях: обычное, disabled, ошибка, загрузка. «Дизайн-токены» и «Движение» оживают при включённом дизайне v2.',
  },

  // ---------- Гость и студент ----------
  {
    id: 'home', live: LP.LiveHome, group: 'Гость и студент', title: 'Главная — лента ивентов', area: 'public', nav: 'home', viewer: 'guest',
    viewerByVariant: { student: 'student', teacher: 'teacher', staff: 'staff' }, width: 'wide', component: P.Home,
    api: [['R', 'GET /api/events'], ['R', 'GET /api/events?audience=students'], ['R', 'GET /api/events/manage?mine=true']],
    variants: [['guest', 'Гость'], ['student', 'Студент (вкладки)'], ['teacher', 'Преподаватель (★ свои)'], ['staff', 'Организатор (★ свои)'], ...LIST_STATES],
    notes: 'Гость видит все открытые ивенты сразу, без фильтров. Студент — вкладки «Все / Для студентов». Преподаватель и организатор видят свои ивенты с пометкой «★ Мой ивент» (флаг is_mine) и вкладку «Мои ивенты»; клик по своему — открыть и редактировать.',
  },
  {
    id: 'search', live: LP.LiveSearch, group: 'Гость и студент', title: 'Поиск', area: 'public', nav: 'search', viewer: 'guest', width: 'wide', component: P.Search,
    api: [['R', 'GET /api/events?q=&price=&format=&tag='], ['R', 'GET /api/events/tags']],
    variants: [['default', 'Без запроса'], ['results', 'Есть результаты'], ['nothing', 'Ничего не нашли']],
  },
  {
    id: 'event', live: LP.LiveEvent, group: 'Гость и студент', title: 'Страница ивента', area: 'public', nav: 'home', viewer: 'guest', viewerByVariant: { registered: 'student', mine: 'teacher' }, width: 'wide', component: P.EventPage,
    api: [['R', 'GET /api/events/:id']],
    variants: [['open', 'Можно записаться'], ['mine', '★ Мой ивент (автор)'], ['registered', 'Уже записан'], ['full', 'Мест нет'], ['cancelled', 'Отменён'], ['forbidden', 'Только студентам (403)'], ['not-found', 'Не найден (404)'], ['loading', 'Загрузка']],
    notes: 'Не показываем статистику («пришло 41 из 86»). Нет кнопки «не смогу прийти».',
  },
  {
    id: 'register', live: LiveRegister, group: 'Гость и студент', title: 'Регистрация на ивент (модалка)', area: 'public', nav: 'home', viewer: 'guest', viewerByVariant: { 'logged-in': 'student' }, width: 'wide', component: P.RegisterModal,
    api: [['C', 'POST /api/events/:id/registrations'], ['C', 'POST /api/auth/register (если «Создать аккаунт»)']],
    variants: [['guest', 'Гость: имя, фамилия, почта'], ['ask-fields', '+ телефон и «откуда»'], ['account', '+ создать аккаунт'], ['logged-in', 'Уже вошёл'], ['account-only', 'Только с аккаунтом'], ['errors', 'Ошибки'], ['full-race', 'Места кончились (409)']],
    notes: 'Аккаунт необязателен. Поля «школа / вуз» нет. Телефон и «откуда узнали» — по настройке ивента (ask_phone, ask_source).',
  },
  {
    id: 'registered', live: LP.LiveTickets, group: 'Гость и студент', title: 'Успех: QR отправлен', area: 'public', nav: 'home', viewer: 'guest', width: 'wide', component: P.RegisteredModal,
    variants: [['new', 'Новый билет'], ['student', 'Определили студента'], ['again', 'Почта уже записана']],
    notes: 'Если почта уже записана — код билета НЕ показываем (иначе любой получит чужой QR), а шлём письмо ещё раз.',
  },
  {
    id: 'tickets', live: LP.LiveTickets, group: 'Гость и студент', title: 'Мои билеты', area: 'public', nav: 'tickets', viewer: 'user', viewerByVariant: { guest: 'guest' }, width: 'wide', component: P.Tickets,
    api: [['R', 'GET /api/me/tickets']],
    variants: [['list', 'Есть билеты'], ['empty', 'Пусто'], ['guest', 'Не вошёл']],
  },
  {
    id: 'ticket-lookup', live: LP.LiveTicketLookup, group: 'Гость и студент', title: 'Найти билет по коду', area: 'public', nav: 'tickets', viewer: 'guest', width: 'narrow', component: P.TicketLookup,
    api: [['R', 'GET /api/registrations/lookup?code=&email=']],
    variants: [['form', 'Форма'], ['error', 'Не найден']],
  },
  {
    id: 'ticket', live: LP.LiveTicket, group: 'Гость и студент', title: 'Билет (письмо с QR)', area: 'public', nav: 'tickets', viewer: 'user', width: 'narrow', component: P.TicketScreen,
    api: [['R', 'GET /api/me/tickets']],
    variants: [['active', 'Действует'], ['cancelled', 'Ивент отменён'], ['used', 'Использован']],
    notes: 'Только QR, имя, время и адрес. Вся остальная информация приходит письмом.',
  },
  {
    id: 'feed', live: LP.LiveFeed, group: 'Гость и студент', title: 'Лента', area: 'public', nav: 'feed', viewer: 'guest', viewerByVariant: { student: 'student' }, width: 'mid', component: P.Feed,
    api: [['R', 'GET /api/posts'], ['C', 'POST /api/posts/:id/like'], ['D', 'DELETE /api/posts/:id/like']],
    variants: [['guest', 'Гость'], ['student', 'Студент'], ['empty', 'Пусто'], ['loading', 'Загрузка']],
  },
  {
    id: 'after', live: LP.LiveMailbox, group: 'Гость и студент', title: 'Письмо после ивента', area: 'public', nav: 'tickets', viewer: 'guest', width: 'narrow', component: P.AfterMail,
    notes: 'Отправляет СИСТЕМА (не человек) после завершения ивента. Кнопки «отписаться» нет.',
  },
  {
    id: 'feedback', live: LP.LiveFeedback, group: 'Гость и студент', title: 'Отзыв об ивенте', area: 'public', nav: 'tickets', viewer: 'guest', width: 'narrow', component: P.FeedbackScreen,
    api: [['C', 'POST /api/feedback'], ['R', 'GET /api/feedback/by-ticket'], ['U', 'PATCH /api/feedback/:id']],
    variants: [['create', 'Новый'], ['edit', 'Редактировать'], ['error', 'Нет оценки'], ['sent', 'Отправлен'], ['too-early', 'Рано (409)']],
    notes: 'Редактировать можно без лимита по времени. Видят только организатор и админ. Удаляет только админ.',
  },

  // ---------- Аккаунт ----------
  {
    id: 'login', live: LA.LiveLogin, group: 'Аккаунт', title: 'Вход', area: 'public', nav: 'profile', viewer: 'guest', width: 'narrow', component: P.Login,
    api: [['—', 'POST /api/auth/login']],
    variants: [['default', 'Форма'], ['error', 'Неверный пароль'], ['pending', 'Ждёт подтверждения'], ['blocked', 'Заблокирован'], ['rejected', 'Отклонён'], ['expired', 'Сессия истекла']],
  },
  {
    id: 'signup', live: LA.LiveSignup, group: 'Аккаунт', title: 'Создать аккаунт', area: 'public', nav: 'profile', viewer: 'guest', width: 'narrow', component: P.Signup,
    api: [['C', 'POST /api/auth/register']],
    variants: [['form', 'Форма'], ['teacher', 'Выбрал «Преподаватель»'], ['errors', 'Ошибки'], ['done-pending', 'Заявка на роль отправлена'], ['done-active', 'Создан → сразу активен']],
    notes: 'Человек сам выбирает роль («Кто вы?», поле requested_role): пользователь, студент, преподаватель, организатор. Админа выбрать нельзя. Преподаватель и организатор — всегда через апрув админа; «студент» с нестуденческой почтой — тоже. До решения действующая роль безопасная (гость/студент по почте), войти нельзя.',
  },
  {
    id: 'forgot', live: LA.LiveForgot, group: 'Аккаунт', title: 'Забыли пароль', area: 'public', nav: 'profile', viewer: 'guest', width: 'narrow', component: P.ForgotPassword,
    api: [['—', 'POST /api/auth/forgot { email }']],
    variants: [['form', 'Форма'], ['sent', 'Отправлено']],
    notes: 'Ответ одинаковый, есть такая почта или нет — чтобы нельзя было проверить, кто зарегистрирован. Письмо со ссылкой #/reset/<токен> приходит в «Почту (демо)».',
  },
  {
    id: 'reset', group: 'Аккаунт', title: 'Новый пароль (ссылка из письма)', area: 'public', nav: 'profile', viewer: 'guest', width: 'narrow', component: P.ResetPassword, live: LA.LiveReset,
    api: [['U', 'POST /api/auth/reset { token, password }']],
    variants: [['form', 'Форма'], ['done', 'Пароль изменён'], ['expired', 'Ссылка устарела']],
    notes: 'Токен одноразовый, живёт 1 час. В базе хранится только его SHA-256 (таблица auth_tokens).',
  },
  {
    id: 'verify', group: 'Аккаунт', title: 'Подтверждение почты', area: 'public', nav: 'profile', viewer: 'guest', width: 'narrow', component: P.VerifyEmail, live: LA.LiveVerify,
    api: [['U', 'POST /api/auth/verify-email { token }'], ['—', 'POST /api/me/verify-email (отправить ещё раз)']],
    variants: [['done', 'Подтверждена'], ['expired', 'Ссылка устарела']],
    notes: 'Письмо «Подтвердите почту» уходит после регистрации. Пока подтверждение ничего не ограничивает — открытый вопрос.',
  },
  {
    id: 'mail', group: 'Аккаунт', title: 'Почта (демо)', area: 'public', nav: 'profile', viewer: 'guest', width: 'mid', component: P.Mailbox, live: LP.LiveMailbox,
    api: [['R', 'GET /api/dev/mail?to='], ['D', 'DELETE /api/dev/mail']],
    variants: [['list', 'Письма'], ['empty', 'Пусто']],
    notes: 'Настоящей отправки писем нет: сервер пишет их в таблицу mail_outbox, а сайт показывает здесь (как Mailpit). Ящик открыт без входа — на настоящем сервере DEMO_MAILBOX=false.',
  },
  {
    id: 'profile', live: LA.LiveProfile, group: 'Аккаунт', title: 'Профиль', area: 'public', nav: 'profile', viewer: 'student',
    viewerByVariant: { user: 'user', teacher: 'teacher', staff: 'staff', admin: 'admin', 'logged-out': 'guest' }, width: 'narrow', component: P.Profile,
    api: [['R', 'GET /api/me']],
    variants: [['student', 'Студент'], ['user', 'Обычный'], ['teacher', 'Преподаватель'], ['staff', 'Организатор'], ['admin', 'Админ'], ['logged-out', 'Не вошёл']],
  },

  // ---------- Преподаватель ----------
  {
    id: 't-events', live: LiveTeacherEvents, group: 'Преподаватель', title: 'Мои ивенты (кабинет)', area: 'teacher', nav: 't-events', viewer: 'teacher', width: 'wide', component: S.TEvents,
    api: [['R', 'GET /api/events/manage'], ['U', 'POST /api/events/:id/publish → на проверку'], ['U', 'POST /api/events/:id/withdraw'], ['D', 'DELETE /api/events/:id']],
    variants: [['list', 'Мои ивенты'], ['submitted', 'Отправлено на проверку'], ['empty', 'Пусто']],
    notes: 'Преподаватель видит и правит только СВОИ ивенты (created_by). Публикует только через проверку админа: черновик → на проверке → опубликован. Админ может вернуть с комментарием. Правка опубликованного снова отправляет его на проверку.',
  },
  {
    id: 't-event-form', live: LS.LiveEventForm, group: 'Преподаватель', title: 'Новое занятие / правка своего', area: 'teacher', nav: 't-events', viewer: 'teacher', width: 'mid',
    component: S.SEventForm, // та же форма, что у организатора, но в режиме преподавателя
    api: [['C', 'POST /api/events (kind=lesson)'], ['U', 'PATCH /api/events/:id'], ['U', 'POST /api/events/:id/publish']],
    variants: [['teacher', 'Новое занятие'], ['teacher-edit', 'Вернули на доработку']],
    notes: 'Тип ивента (kind): мероприятие, занятие или консультация. По умолчанию у преподавателя — «Занятие для студентов».',
  },
  {
    id: 'profile-edit', live: LA.LiveProfileEdit, group: 'Аккаунт', title: 'Редактировать профиль', area: 'public', nav: 'profile', viewer: 'student', width: 'narrow', component: P.ProfileEdit,
    api: [['U', 'PATCH /api/me'], ['U', 'PATCH /api/me/password']],
    variants: [['default', 'Форма'], ['errors', 'Ошибки'], ['saved', 'Сохранено']],
    notes: 'Почту и роль пользователь сам менять не может (сервер игнорирует эти поля).',
  },
  {
    id: 'delete-account', live: LA.LiveDeleteAccount, group: 'Аккаунт', title: 'Удалить аккаунт', area: 'public', nav: 'profile', viewer: 'student', width: 'narrow', component: P.DeleteAccount,
    api: [['D', 'DELETE /api/me']],
    variants: [['confirm', 'Подтверждение'], ['error', 'Неверный пароль']],
    notes: 'Мягкое удаление: строка остаётся, данные обезличиваются (status = deleted).',
  },

  // ---------- Организатор ----------
  {
    id: 's-events', live: LS.LiveManageEvents, group: 'Организатор', title: 'Ивенты', area: 'staff', nav: 's-events', viewer: 'staff', width: 'wide', component: S.SEvents,
    api: [['R', 'GET /api/events/manage'], ['U', 'POST /api/events/:id/publish'], ['C', 'POST /api/events/:id/duplicate'], ['D', 'DELETE /api/events/:id']],
    variants: [['all', 'Все'], ['mine', '★ Мои'], ['drafts', 'Черновики'], ['empty', 'Пусто'], ['loading', 'Загрузка']],
  },
  {
    id: 's-event-form', live: LS.LiveEventForm, group: 'Организатор', title: 'Создать / править ивент', area: 'staff', nav: 's-events', viewer: 'staff', width: 'mid', component: S.SEventForm,
    api: [['C', 'POST /api/events'], ['U', 'PATCH /api/events/:id'], ['U', 'POST /api/events/:id/publish'], ['U', 'POST /api/events/:id/cancel'], ['D', 'DELETE /api/events/:id']],
    variants: [['new', 'Новый'], ['edit', 'Правка'], ['errors', 'Ошибки'], ['rejected', 'Вернул модератор'], ['cancel', 'Отмена ивента'], ['delete-blocked', 'Удалить нельзя']],
    notes: 'Если есть регистрации — отмена вместо удаления, билеты остаются с пометкой «ивент отменён».',
  },
  {
    id: 's-event-stats', live: LS.LiveEventStats, group: 'Организатор', title: 'Статистика ивента', area: 'staff', nav: 's-events', viewer: 'staff', width: 'mid', component: S.SEventStats,
    api: [['R', 'GET /api/events/:id/stats']],
  },
  {
    id: 's-attendees', live: LS.LiveAttendees, group: 'Организатор', title: 'Участники', area: 'staff', nav: 's-attendees', viewer: 'staff', width: 'mid', component: S.SAttendees,
    api: [['R', 'GET /api/events/:id/registrations?q='], ['U', 'POST /api/registrations/:id/check-in'], ['U', 'DELETE /api/registrations/:id/check-in'], ['U', 'PATCH /api/registrations/:id']],
    variants: [['list', 'Список'], ['search-empty', 'Не нашли'], ['none', 'Никто не записался'], ['edit', 'Исправить данные'], ['loading', 'Загрузка']],
  },
  {
    id: 's-door', live: LS.LiveDoor, group: 'Организатор', title: 'Вход (сканер QR)', area: 'staff', nav: 's-door', viewer: 'staff', width: 'narrow', component: S.SDoor,
    api: [['U', 'POST /api/check-in/scan']],
    variants: [['idle', 'Ожидание'], ['ok', 'Пускаем'], ['used', 'Уже использован'], ['other-event', 'Другой ивент'], ['not-found', 'Не найден'], ['cancelled', 'Аннулирован']],
  },
  {
    id: 's-templates', live: LS.LiveTemplates, group: 'Организатор', title: 'Письма', area: 'staff', nav: 's-templates', viewer: 'staff', width: 'mid', component: S.STemplates,
    api: [['R', 'GET /api/email-templates'], ['U', 'PUT /api/email-templates/:key'], ['—', 'POST /api/email-templates/:key/test']],
    variants: [['confirm', 'Подтверждение'], ['remind', 'Напоминание'], ['after', 'После ивента'], ['test-sent', 'Тест отправлен']],
  },
  {
    id: 's-more', group: 'Организатор', title: 'Ещё (меню)', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SMore,
  },
  {
    id: 's-posts', live: LS.LivePosts, group: 'Организатор', title: 'Посты', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SPosts,
    api: [['R', 'GET /api/posts/manage?status='], ['D', 'DELETE /api/posts/:id']],
    variants: [['list', 'Список'], ['empty', 'Пусто']],
  },
  {
    id: 's-post-form', live: LS.LivePostForm, group: 'Организатор', title: 'Новый пост / правка', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SPostForm,
    api: [['C', 'POST /api/posts'], ['U', 'PATCH /api/posts/:id']],
    variants: [['new', 'Новый'], ['edit', 'Правка'], ['errors', 'Ошибки'], ['rejected', 'Отклонён модератором']],
    notes: 'Пост организатора уходит на модерацию (pending), если это включено в настройках. Пост админа публикуется сразу.',
  },
  {
    id: 's-feedback', live: LS.LiveStaffFeedback, group: 'Организатор', title: 'Отзывы', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SFeedback,
    api: [['R', 'GET /api/feedback?event_id=']],
    variants: [['list', 'Список'], ['empty', 'Пусто']],
  },
  {
    id: 's-crm', live: LS.LiveCrm, group: 'Организатор', title: 'Лиды в CRM', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SCrm,
    api: [['R', 'GET /api/crm/leads'], ['U', 'POST /api/registrations/:id/crm'], ['U', 'POST /api/events/:id/registrations/crm']],
    variants: [['list', 'Список'], ['empty', 'Некого передавать']],
  },
  {
    id: 's-checklists', live: LS.LiveChecklists, group: 'Организатор', title: 'Чек-листы', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SChecklists,
    api: [['R', 'GET /api/checklists'], ['C', 'POST /api/checklists']],
    variants: [['list', 'Список'], ['error', 'Ошибка создания']],
  },
  {
    id: 's-checklist', live: LS.LiveChecklist, group: 'Организатор', title: 'Чек-лист (пункты)', area: 'staff', nav: 's-more', viewer: 'staff', width: 'mid', component: S.SChecklist,
    api: [['R', 'GET /api/checklists/:id'], ['C', 'POST /api/checklists/:id/items'], ['U', 'PATCH /api/checklists/items/:id'], ['D', 'DELETE /api/checklists/items/:id'], ['D', 'DELETE /api/checklists/:id']],
    variants: [['detail', 'Пункты'], ['add-error', 'Пустой пункт'], ['delete', 'Удалить чек-лист']],
  },

  // ---------- Админ ----------
  {
    id: 'a-overview', live: LAd.LiveOverview, group: 'Админ', title: 'Обзор', area: 'admin', nav: 'a-overview', viewer: 'admin', width: 'mid', component: A.AOverview,
    api: [['R', 'GET /api/admin/overview'], ['R', 'GET /api/admin/audit-log?limit=4']],
    variants: [['default', 'Есть задачи'], ['clear', 'Всё разобрано'], ['loading', 'Загрузка']],
  },
  {
    id: 'a-moderation', live: LAd.LiveModeration, group: 'Админ', title: 'Модерация (pending)', area: 'admin', nav: 'a-moderation', viewer: 'admin', width: 'mid', component: A.AModeration,
    api: [['R', 'GET /api/admin/moderation'], ['U', 'POST /api/users/:id/approve { role? }'], ['U', 'POST /api/users/:id/reject { reason }'], ['U', 'POST /api/posts/:id/approve | reject'], ['U', 'POST /api/events/:id/approve | reject']],
    variants: [['users', 'Аккаунты'], ['posts', 'Посты'], ['events', 'Ивенты'], ['reject', 'Отклонить с причиной'], ['empty', 'Очередь пуста']],
    notes: 'Аккаунты: видно, какую роль человек просит. Админ выбирает: «Принять» (дать запрошенную), сменить роль в дропдауне и «Подтвердить как …», или «Отклонить». Админ-панель проверки. Всё, что в статусе pending: новые аккаунты, посты и ивенты/занятия преподавателей и организаторов (видно тип и автора). Отклонение — с причиной: ивент возвращается автору черновиком с комментарием.',
  },
  {
    id: 'a-users', live: LAd.LiveUsers, group: 'Админ', title: 'Люди', area: 'admin', nav: 'a-users', viewer: 'admin', width: 'mid', component: A.AUsers,
    api: [['R', 'GET /api/users?q=&role=&status='], ['U', 'POST /api/users/:id/block | unblock']],
    variants: [['all', 'Все'], ['pending', 'Ждут подтверждения'], ['blocked', 'Заблокированные'], ['search-empty', 'Не нашли'], ['loading', 'Загрузка']],
  },
  {
    id: 'a-user', live: LAd.LiveUser, group: 'Админ', title: 'Карточка пользователя', area: 'admin', nav: 'a-users', viewer: 'admin', width: 'mid', component: A.AUser,
    api: [['R', 'GET /api/users/:id'], ['U', 'PATCH /api/users/:id'], ['U', 'POST /api/users/:id/password'], ['D', 'DELETE /api/users/:id']],
    variants: [['active', 'Активный'], ['pending', 'Ждёт подтверждения'], ['blocked', 'Заблокирован'], ['delete', 'Удаление']],
    notes: 'Себя нельзя заблокировать, удалить или сменить себе роль.',
  },
  {
    id: 'a-user-new', live: LAd.LiveUserNew, group: 'Админ', title: 'Новый пользователь', area: 'admin', nav: 'a-users', viewer: 'admin', width: 'narrow', component: A.AUserNew,
    api: [['C', 'POST /api/users']],
    variants: [['form', 'Форма'], ['errors', 'Ошибки']],
  },
  {
    id: 'a-events', live: LiveAdminEvents, group: 'Админ', title: 'Все ивенты', area: 'admin', nav: 'a-events', viewer: 'admin', width: 'wide', component: A.AEvents,
    api: [['R', 'GET /api/events/manage'], ['U', 'POST /api/events/:id/approve | reject']],
    variants: [['all', 'Все'], ['pending', 'На модерации']],
  },
  {
    id: 'a-content', live: LAd.LiveContent, group: 'Админ', title: 'Контент: посты и отзывы', area: 'admin', nav: 'a-content', viewer: 'admin', width: 'mid', component: A.AContent,
    api: [['R', 'GET /api/posts/manage'], ['U', 'POST /api/posts/:id/pin | hide'], ['D', 'DELETE /api/posts/:id'], ['R', 'GET /api/feedback'], ['D', 'DELETE /api/feedback/:id']],
    variants: [['posts', 'Посты'], ['feedback', 'Отзывы'], ['delete', 'Удаление']],
  },
  {
    id: 'a-settings', live: LAd.LiveSettings, group: 'Админ', title: 'Настройки', area: 'admin', nav: 'a-settings', viewer: 'admin', width: 'narrow', component: A.ASettings,
    api: [['R', 'GET /api/settings'], ['U', 'PATCH /api/settings']],
    variants: [['default', 'Форма'], ['saved', 'Сохранено']],
  },
  {
    id: 'a-audit', live: LAd.LiveAudit, group: 'Админ', title: 'Журнал действий', area: 'admin', nav: 'a-overview', viewer: 'admin', width: 'wide', component: A.AAudit,
    api: [['R', 'GET /api/admin/audit-log']],
    variants: [['list', 'Записи'], ['empty', 'Пусто']],
    notes: 'Только чтение. Создаёт записи сам сервер при каждом важном действии.',
  },

  // ---------- Системные ----------
  { id: '404', group: 'Системные', title: '404 — не найдено', area: 'public', viewer: 'guest', width: 'narrow', component: Sys.NotFound },
  { id: '403', group: 'Системные', title: '403 — нет доступа', area: 'public', viewer: 'student', width: 'narrow', component: Sys.Forbidden },
  { id: '401', group: 'Системные', title: '401 — нужно войти', area: 'public', viewer: 'guest', width: 'narrow', component: Sys.Unauthorized },
  { id: '500', group: 'Системные', title: '500 — ошибка сервера', area: 'public', viewer: 'guest', width: 'narrow', component: Sys.ServerError },
  { id: 'offline', group: 'Системные', title: 'Нет интернета', area: 'public', viewer: 'guest', width: 'narrow', component: Sys.Offline },
  { id: 'loading', group: 'Системные', title: 'Загрузка страницы', area: 'public', viewer: 'guest', width: 'narrow', component: Sys.Loading },
]
