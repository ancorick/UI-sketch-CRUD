// Формы Event Hub. Каждая форма = набор полей одной сущности.
import { useState } from 'react'
// name каждого поля = ключ в JSON для API = колонка в базе. Сверяй с backend/src/fields.js.
// errors — объект { поле: 'текст ошибки' }, ровно такой возвращает сервер при 400.
import { events, fmtDate, LABELS, money, settings } from '../mock'
import { Button, Card, Checkbox, Disclosure, FileInput, LinkButton, Note, PasswordInput, Rating, Section, Segmented, Select, Switch, TagsInput, TextArea, TextInput } from '../ui'

const roleOptions = Object.entries(LABELS.role)

// ---------- Ивент: POST /api/events, PATCH /api/events/:id ----------
export function EventForm({ event: e, errors = {} }) {
  return (
    <form onSubmit={ev => ev.preventDefault()} noValidate>
      <Section>Тип (поле kind)</Section>
      <Segmented value={e.kind || 'event'} items={Object.entries(LABELS.event_kind)} />
      <Section>Что и когда</Section>
      <TextInput label="Название (громкий заголовок)" name="title" value={e.title} required error={errors.title} help="До 140 символов" />
      <div className="cols2">
        <TextInput label="Дата" name="event_date" type="date" value={e.event_date} required error={errors.event_date} />
        <TextInput label="Время" name="event_time" type="time" value={e.event_time} />
      </div>
      <TextInput label="Место" name="place" value={e.place} required error={errors.place} help="Адрес или «Онлайн»" />
      <Checkbox label="Онлайн-ивент" name="is_online" checked={e.is_online} hint="Попадёт в фильтр «Онлайн» в поиске" />

      <Section>Для кого</Section>
      <Segmented value={e.students_only ? 1 : 0} items={[[0, 'Открытый'], [1, 'Только для студентов']]} />
      <div className="cols2">
        <TextInput label="Цена, ֏" name="price" type="number" min="0" value={e.price} help="0 = бесплатно" error={errors.price} />
        <TextInput label="Вместимость, мест" name="capacity" type="number" min="1" value={e.capacity} required error={errors.capacity} help={`По умолчанию ${settings.default_capacity}`} />
      </div>

      <Section>Страница ивента</Section>
      <FileInput label="Обложка ивента (cover_url)" />
      <TextArea label="О чём речь" name="about" value={e.about} help="Коротко: что будет, кому полезно" />
      <TagsInput value={e.tags} />

      <Section>Поля формы регистрации</Section>
      <Disclosure title="Какие поля спрашивать у гостя" defaultOpen>
        <Checkbox label="Имя" checked disabled />
        <Checkbox label="Фамилия" checked disabled />
        <Checkbox label="Почта" checked disabled />
        <Checkbox label="Телефон" name="ask_phone" checked={e.ask_phone} />
        <Checkbox label="Откуда узнал(а) о нас" name="ask_source" checked={e.ask_source} />
        <Note>Поля «школа / вуз» нет нарочно (принятое решение).</Note>
      </Disclosure>

      <Section>Предпросмотр карточки</Section>
      <Card image="картинка ивента">
        <h3>{e.title || 'Громкий заголовок'}</h3>
        <div className="meta">{fmtDate(e.event_date, e.event_time)}{e.place && ' · ' + e.place}</div>
        <span className="price">{money(e.price)}</span>
      </Card>
    </form>
  )
}

// ---------- Регистрация на ивент: POST /api/events/:id/registrations ----------
// withAccount = раскрыта ссылка «Создать аккаунт» → появляется пароль (тогда ещё и POST /api/auth/register)
export function RegistrationForm({ event: e, withAccount, loggedIn, errors = {} }) {
  return (
    <form onSubmit={ev => ev.preventDefault()} noValidate>
      <div className="meta" style={{ marginBottom: 12 }}><b>{e.title}</b> · {fmtDate(e.event_date, e.event_time)}</div>
      {withAccount && (
        <>
          <Button variant="ghost"><b>G</b> Продолжить с Google</Button>
          <div className="or"><span>или</span></div>
        </>
      )}
      <TextInput label="Имя" name="first_name" required error={errors.first_name} value={loggedIn?.first_name} autoComplete="given-name" />
      <TextInput label="Фамилия" name="last_name" required error={errors.last_name} value={loggedIn?.last_name} autoComplete="family-name" />
      <TextInput label="Почта" name="email" type="email" required error={errors.email} value={loggedIn?.email} disabled={!!loggedIn}
        help={loggedIn ? 'Билет придёт на почту аккаунта' : 'Сюда придёт QR-код'} autoComplete="email" />
      {e.ask_phone && <TextInput label="Телефон" name="phone" type="tel" required error={errors.phone} autoComplete="tel" />}
      {e.ask_source && <Select label="Откуда узнал(а) о нас" name="source" placeholder="Выбери…" options={[['Instagram', 'Instagram'], ['Друзья', 'Друзья'], ['Сайт', 'Сайт'], ['Другое', 'Другое']]} />}
      {withAccount && <PasswordInput required error={errors.password} help="Минимум 6 символов. Аккаунт нужен для постоянной рассылки" />}
      <p className="hint">Почта на {settings.student_domains.join(', ')} → система поймёт, что ты студент.</p>
      <Button type="submit">Зарегистрироваться</Button>
      {!loggedIn && <LinkButton>{withAccount ? 'Без аккаунта, только билет' : 'Создать аккаунт'}</LinkButton>}
      {!loggedIn && <LinkButton>Уже есть аккаунт? Войти</LinkButton>}
    </form>
  )
}

// ---------- Вход: POST /api/auth/login ----------
export const LoginForm = ({ error }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextInput label="Почта" name="email" type="email" required autoComplete="email" />
    <PasswordInput required />
    {error && <Note><b>{error}</b></Note>}
    <Button type="submit">Войти</Button>
    <LinkButton>Забыли пароль?</LinkButton>
    <LinkButton>Нет аккаунта? Зарегистрироваться</LinkButton>
  </form>
)

// ---------- Создание аккаунта: POST /api/auth/register ----------
// «Кто вы?» — поле requested_role. Админа попросить нельзя (его назначает только админ).
const SELF_ROLES = [
  ['guest', 'Пользователь', 'Хожу на ивенты'],
  ['student', 'Студент', 'Учусь в Академии'],
  ['teacher', 'Преподаватель', 'Провожу занятия · нужен апрув'],
  ['staff', 'Организатор', 'Устраиваю ивенты · нужен апрув'],
]
export function RolePicker({ value = 'guest', onChange, error }) {
  const [inner, setInner] = useState(value)
  const own = onChange ? value : inner            // с onChange — управляемый (живая форма), без — сам по себе (скетч)
  const setOwn = v => (onChange ? onChange(v) : setInner(v))
  return (
    <fieldset className="radio">
      <legend>Кто вы? (роль, которую просите)</legend>
      <div className="role-picker">
        {SELF_ROLES.map(([v, l, hint]) => (
          <label className="chk" key={v}>
            <input type="radio" name="requested_role" value={v} checked={own === v} onChange={() => setOwn(v)} />
            <span>{l}<small>{hint}</small></span>
          </label>
        ))}
      </div>
      {error && <p className="hint" role="alert"><b>⚠ {error}</b></p>}
    </fieldset>
  )
}

export const SignupForm = ({ errors = {}, role }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <Button variant="ghost"><b>G</b> Продолжить с Google</Button>
    <div className="or"><span>или</span></div>
    <div className="cols2">
      <TextInput label="Имя" name="first_name" required error={errors.first_name} />
      <TextInput label="Фамилия" name="last_name" required error={errors.last_name} />
    </div>
    <TextInput label="Почта" name="email" type="email" required error={errors.email} help={`Почта на ${settings.student_domains[0]} — студента подтвердим автоматически`} />
    <TextInput label="Телефон (необязательно)" name="phone" type="tel" error={errors.phone} />
    <PasswordInput required error={errors.password} help="Минимум 6 символов" />
    <RolePicker value={role} error={errors.requested_role} />
    <Checkbox label="Согласен(на) с правилами и обработкой данных" />
    <Note>Роль «Преподаватель» и «Организатор» подтверждает администратор: он может принять её, выдать другую роль или отклонить заявку. Билеты на ивенты можно брать и без аккаунта.</Note>
    <Button type="submit">Создать аккаунт</Button>
    <LinkButton>Уже есть аккаунт? Войти</LinkButton>
  </form>
)

// ---------- Профиль: PATCH /api/me ----------
export const ProfileForm = ({ user, errors = {} }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextInput label="Имя" name="first_name" value={user.first_name} required error={errors.first_name} />
    <TextInput label="Фамилия" name="last_name" value={user.last_name} required error={errors.last_name} />
    <TextInput label="Почта" name="email" value={user.email} disabled help="Почту поменять нельзя: от неё зависит статус студента и билеты" />
    <TextInput label="Телефон" name="phone" type="tel" value={user.phone} error={errors.phone} />
    <Button type="submit">Сохранить</Button>
  </form>
)

// ---------- Пароль: PATCH /api/me/password ----------
export const PasswordForm = ({ errors = {} }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <PasswordInput label="Текущий пароль" name="current_password" required error={errors.current_password} />
    <PasswordInput label="Новый пароль" name="new_password" required error={errors.new_password} help="Минимум 6 символов" />
    <Button type="submit" variant="ghost">Сменить пароль</Button>
  </form>
)

// ---------- Пост: POST /api/posts, PATCH /api/posts/:id ----------
export const PostForm = ({ post = {}, errors = {} }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextArea label="Текст поста" name="text" value={post.text} required error={errors.text} help="До 3000 символов" />
    <Section>Тип</Section>
    <Segmented value={post.type || 'announcement'} items={Object.entries(LABELS.post_type)} />
    <Section>Кому</Section>
    <Segmented value={post.students_only ? 1 : 0} items={[[0, 'Всем'], [1, 'Только студентам']]} />
    <div className="cols2">
      <TextInput label="Подпись автора" name="author_name" value={post.author_name} help="Пусто = ваше имя" />
      <TextInput label="Должность / роль" name="author_title" value={post.author_title} help="«Организатор», «Выпускница»" />
    </div>
    <Select label="Ссылка на ивент" name="event_id" value={post.event_id ?? ''} placeholder="Без ссылки на ивент"
      options={events.filter(e => e.status === 'published').map(e => [e.id, e.title])} />
    {settings.require_post_approval && <Note>Пост уйдёт на модерацию. Админ публикует сразу.</Note>}
    <Button type="submit">{post.id ? 'Сохранить' : 'Опубликовать в ленте'}</Button>
  </form>
)

// ---------- Пользователь (админ): POST /api/users, PATCH /api/users/:id ----------
export const UserForm = ({ user = {}, isNew, errors = {} }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <div className="cols2">
      <TextInput label="Имя" name="first_name" value={user.first_name} required error={errors.first_name} />
      <TextInput label="Фамилия" name="last_name" value={user.last_name} required error={errors.last_name} />
    </div>
    <TextInput label="Почта" name="email" type="email" value={user.email} required={isNew} disabled={!isNew} error={errors.email} />
    <TextInput label="Телефон" name="phone" type="tel" value={user.phone} />
    <Select label="Роль" name="role" value={user.role || 'guest'} options={roleOptions} help="staff и admin назначает только админ" />
    {isNew && <PasswordInput label="Временный пароль" required error={errors.password} help="Человек сменит его в профиле" />}
    <Button type="submit">{isNew ? 'Создать пользователя' : 'Сохранить'}</Button>
  </form>
)

// ---------- Отзыв: POST /api/feedback, PATCH /api/feedback/:id ----------
export const FeedbackForm = ({ value = {}, edit, error }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <Section>Оценка *</Section>
    <Rating value={value.rating} />
    {error && <p className="hint" role="alert"><b>⚠ {error}</b></p>}
    <TextArea label="Что понравилось и что улучшить (необязательно)" name="text" value={value.text} />
    <Button type="submit" disabled={!value.rating && !error}>{edit ? 'Сохранить изменения' : 'Отправить'}</Button>
  </form>
)

// ---------- Настройки: PATCH /api/settings ----------
export const SettingsForm = () => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextInput label="Название в шапке" name="brand" value={settings.brand} required />
    <TextInput label="Студенческие домены почты (через запятую)" name="student_domains" value={settings.student_domains.join(', ')}
      help="Почта на таком домене = роль «Студент», видит вкладку «Для студентов»" />
    <TextInput label="Вместимость нового ивента по умолчанию" name="default_capacity" type="number" min="1" value={settings.default_capacity} />
    <Section>Регистрация</Section>
    <Switch label="Билет без аккаунта" hint="Гость может записаться, введя только имя и почту" checked={settings.guest_registration_enabled} />
    <Section>Модерация (pending)</Section>
    <Switch label="Подтверждать новые аккаунты" hint="Новые аккаунты получают статус «ждёт подтверждения»" checked={settings.require_account_approval} />
    <Switch label="Модерировать посты организаторов" hint="Посты staff уходят на проверку, посты админа — сразу" checked={settings.require_post_approval} />
    <Switch label="Модерировать ивенты организаторов" hint="«Опубликовать» отправляет ивент админу на проверку" checked={settings.require_event_approval} />
    <Button type="submit" style={{ marginTop: 12 }}>Сохранить</Button>
  </form>
)

// ---------- Причина (отклонить / заблокировать / отменить) ----------
export const ReasonForm = ({ label = 'Причина', yes = 'Отклонить', help = 'Её увидит автор' }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextArea label={label} name="reason" help={help} />
    <Button type="submit">{yes}</Button>
    <LinkButton>Отмена</LinkButton>
  </form>
)

// ---------- Шаблон письма: PUT /api/email-templates/:key ----------
export const TemplateForm = ({ template }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    <TextInput label="Тема" name="subject" value={template.subject} required />
    <TextArea label="Текст" name="body" value={template.body} required />
    <p className="hint">Переменные: <span className="mono">{'{name} {event} {date} {place}'}</span></p>
    <Button type="submit">Сохранить</Button>
  </form>
)

// ---------- Найти билет без аккаунта: GET /api/registrations/lookup ----------
export const TicketLookupForm = ({ error }) => (
  <form onSubmit={ev => ev.preventDefault()} noValidate>
    {error && <Note><b>⚠ {error}</b></Note>}
    <TextInput label="Код билета" name="code" placeholder="EH-XXXXXXXX" required help="Есть в письме под QR" />
    <TextInput label="Почта, на которую брали билет" name="email" type="email" required />
    <Button type="submit">Найти билет</Button>
  </form>
)
