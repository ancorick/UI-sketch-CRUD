// Публичные экраны: гость (без аккаунта), обычный пользователь, студент.
// Каждый экран принимает variant — состояние, которое сейчас показываем (пусто, ошибка, загрузка, ...).
import { useState } from 'react'
import { go } from '../nav'
import { eventById, events, fmtDate, fullName, isMine, LABELS, money, myTickets, posts, registrations, settings, viewer } from '../mock'
import {
  Actions, Avatar, BackLink, Badge, Button, Chip, Empty, ErrorBox, FormErrors, ImageBox, KeyValue,
  LinkButton, Modal, Note, PasswordInput, Row, SearchInput, Section, Segmented, StatusBadge, Tabs, Toast,
} from '../ui'
import { EventCard, PostCard, StaffEventCard, TicketCard, TicketMail } from '../domain/Cards'
import { FeedbackForm, LoginForm, PasswordForm, ProfileForm, RegistrationForm, SignupForm, TicketLookupForm } from '../domain/Forms'

const published = events.filter(e => e.status === 'published')
const SkeletonGrid = () => <div className="grid g3">{[1, 2, 3].map(i => <div key={i} className="skel block" />)}</div>

// ---------- Главная: R events ----------
// Преподаватель и организатор видят в общей ленте свои ивенты с пометкой «★ Мой ивент» (флаг is_mine)
// и вкладку «Мои ивенты» — только свои, включая черновики и те, что на проверке.
export function Home({ variant }) {
  const student = variant === 'student'
  const creator = variant === 'teacher' || variant === 'staff'
  const me = creator ? viewer[variant] : null
  const seesStudents = student || creator
  const [tab, setTab] = useState('all')
  const list = tab === 'mine'
    ? events.filter(e => isMine(e, me))                         // GET /api/events/manage?mine=true
    : published.filter(e => (seesStudents ? tab === 'all' || e.students_only : !e.students_only))
  const tabs = [['all', 'Все'], ['stu', 'Для студентов']]
  if (creator) tabs.push(['mine', '★ Мои ивенты', events.filter(e => isMine(e, me)).length])
  return (
    <>
      <h1 className="page">Найди <span className="accent">своё дело</span></h1>
      <p className="lead">Ивенты и занятия Picsart Academy: выбрать профессию и стать востребованным специалистом.</p>
      {seesStudents && <Tabs value={tab} onChange={setTab} items={tabs} />}
      {tab === 'mine' && <Note>Здесь все ваши ивенты, включая черновики и те, что на проверке у админа. Нажмите на карточку, чтобы открыть и редактировать.</Note>}
      {variant === 'loading' ? <SkeletonGrid />
        : variant === 'empty' ? <Empty icon="▤" title="Пока нет ивентов">Загляни позже: новые ивенты анонсируем в ленте.</Empty>
          : variant === 'error' ? <ErrorBox />
            : (
              <div className="grid g3">
                {list.map(e => tab === 'mine'
                  ? <StaffEventCard key={e.id} event={e} mine teacher={variant === 'teacher'} />
                  : <EventCard key={e.id} event={e} mine={isMine(e, me)} />)}
              </div>
            )}
    </>
  )
}

// ---------- Поиск: R events с фильтрами ----------
export function Search({ variant }) {
  const q = variant === 'results' ? 'IT' : variant === 'nothing' ? 'балет' : ''
  const pool = published.filter(e => !e.students_only)
  const res = variant === 'nothing' ? [] : variant === 'results' ? pool.filter(e => e.tags.includes('IT')) : pool
  const tags = [...new Set(pool.flatMap(e => e.tags))].slice(0, 8)
  return (
    <>
      <h1 className="page">Поиск</h1>
      <p className="lead">Найди ивент под себя: тема, формат, цена.</p>
      <SearchInput hero placeholder="Что ищешь? Например: дизайн, IT, онлайн" value={q} />
      <Section>Цена</Section>
      <Segmented value={variant === 'results' ? 'free' : 'any'} items={[['any', 'Любая'], ['free', 'Бесплатно'], ['paid', 'Платные']]} />
      <Section>Формат</Section>
      <Segmented value="any" items={[['any', 'Любой'], ['online', 'Онлайн'], ['offline', 'Офлайн']]} />
      {!q && (
        <>
          <Section>Популярное</Section>
          <div className="chips">{tags.map(t => <Chip key={t} onClick={() => go('search', 'results')}>{t}</Chip>)}</div>
        </>
      )}
      <Section>{q ? 'Найдено: ' + res.length : `Все ближайшие (${res.length})`}</Section>
      <div className="grid g3">
        {res.map(e => <EventCard key={e.id} event={e} />)}
        {!res.length && <Empty icon="⌕" title="Ничего не нашли">Попробуй другое слово или сбрось фильтры.</Empty>}
      </div>
      {q && <Button variant="ghost" onClick={() => go('search')}>Сбросить поиск</Button>}
    </>
  )
}

// ---------- Страница ивента: R event (+ кнопка C registration) ----------
export function EventPage({ variant }) {
  if (variant === 'forbidden') {
    return (
      <>
        <BackLink to="home" />
        <Empty icon="⊘" title="Этот ивент только для студентов">Войди с почтой на {settings.student_domains[0]}, чтобы его увидеть и записаться.</Empty>
        <Button onClick={() => go('login')}>Войти</Button>
      </>
    )
  }
  if (variant === 'loading') return <><BackLink to="home" /><div className="skel block" /><div className="skel h28 w60" /><div className="skel" /><div className="skel w40" /></>
  if (variant === 'not-found') return <><BackLink to="home" /><Empty icon="?" title="Ивент не найден">Возможно, ссылка устарела или ивент ещё в черновике.</Empty></>

  // mine — свой ивент преподавателя: сверху панель автора (статус, «Редактировать», «Участники»)
  const e = variant === 'full' ? eventById(5) : variant === 'cancelled' ? eventById(9) : variant === 'mine' ? eventById(10) : eventById(1)
  const ownerBar = variant === 'mine' && (
    <div className="note solid" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
      <span><Badge tone="good">★ Это ваш ивент</Badge> <StatusBadge kind="event_status" value={e.status} /> Записались: <b>{e.registered_count} / {e.capacity}</b></span>
      <Actions>
        <Button size="sm" onClick={() => go('t-event-form', 'teacher-edit')}>Редактировать</Button>
        <Button size="sm" variant="ghost" onClick={() => go('s-attendees')}>Участники</Button>
        <Button size="sm" variant="ghost" onClick={() => go('t-events')}>Все мои ивенты</Button>
      </Actions>
    </div>
  )
  const cta = {
    mine: <Button variant="ghost" onClick={() => go('t-event-form', 'teacher-edit')}>Редактировать ивент</Button>,
    registered: <Button onClick={() => go('ticket', 'active')}>Ты записан · открыть билет</Button>,
    full: <Button disabled>Мест нет</Button>,
    cancelled: <Button disabled>Ивент отменён</Button>,
  }[variant] || <Button onClick={() => go('register', 'guest')}>Зарегистрироваться</Button>

  return (
    <>
      <BackLink to="home" />
      {ownerBar}
      <div className="split">
        <div><ImageBox big>{e.students_only ? <Badge>Только студентам</Badge> : 'картинка или видео ивента'}</ImageBox></div>
        <div>
          <h1 className="title">{e.title}</h1>
          <div className="meta" style={{ fontSize: 15 }}>{fmtDate(e.event_date, e.event_time)} · {e.place}</div>
          <div className="chips" style={{ marginTop: 10 }}>{e.tags.map(t => <Chip key={t}>{t}</Chip>)}</div>
          {variant === 'full' && <Note>Все места заняты. Следи за новыми ивентами в ленте.</Note>}
          {variant === 'cancelled' && <Note><b>Ивент отменён.</b> {e.cancel_reason}</Note>}
          <div className="about"><h4>О ЧЁМ РЕЧЬ</h4>{e.about || 'Описание скоро появится.'}</div>
          <div className="bar"><span className="p">{money(e.price)}</span>{cta}</div>
          <Button variant="ghost" style={{ marginTop: 8 }}>Поделиться ссылкой</Button>
          <p className="hint" style={{ marginTop: 12 }}>Статистику («пришло 41 из 86») гостям не показываем. Кнопки «не смогу прийти» нет.</p>
        </div>
      </div>
    </>
  )
}

// ---------- Модалка регистрации: C registration (+ C user, если «Создать аккаунт») ----------
export function RegisterModal({ variant }) {
  const base = eventById(1)
  const event = variant === 'ask-fields' ? { ...base, ask_phone: true, ask_source: true } : base
  const errors = variant === 'errors' ? { first_name: 'Введи имя', email: 'Нужна почта вида name@mail.am', password: undefined } : {}
  const withAccount = variant === 'account' || variant === 'account-only'
  return (
    <>
      <EventPage variant="open" />
      <Modal title="Регистрация">
        {variant === 'account-only' && <Note>Сейчас записаться можно только с аккаунтом (так настроил админ).</Note>}
        {variant === 'errors' && <FormErrors items={['Имя: введи имя', 'Почта: нужна почта вида name@mail.am']} />}
        {variant === 'full-race' && <Note><b>Пока ты заполнял форму, места закончились.</b> Ответ сервера: 409 «Все места заняты».</Note>}
        <RegistrationForm event={event} withAccount={withAccount} loggedIn={variant === 'logged-in' ? viewer.student : null} errors={errors} />
      </Modal>
    </>
  )
}

// ---------- Успех регистрации ----------
export function RegisteredModal({ variant }) {
  return (
    <>
      <EventPage variant="registered" />
      <Modal center title={variant === 'again' ? 'Эта почта уже записана' : 'QR-код отправлен на почту'}>
        <div className="tick" aria-hidden>✓</div>
        <p style={{ fontWeight: 700, marginBottom: 6 }}>
          {variant === 'again' ? 'Билет отправлен на anna@student.am ещё раз' : 'В письме: QR, время и адрес'}
        </p>
        <p className="meta" style={{ marginBottom: 14 }}>Не пришло? Проверь папку «Спам».</p>
        {variant === 'student' && <Note>Нашли тебя по почте: ты студент. На главной появилась вкладка «Для студентов».</Note>}
        <Button variant="ghost">Отправить ещё раз</Button>
        {variant !== 'again' && <Button onClick={() => go('ticket', 'active')}>Открыть билет</Button>}
        <LinkButton onClick={() => go('event', 'registered')}>Закрыть</LinkButton>
      </Modal>
    </>
  )
}

// ---------- Вход ----------
export function Login({ variant }) {
  const error = {
    error: 'Неверная почта или пароль',
    pending: 'Аккаунт ждёт подтверждения администратора',
    blocked: 'Аккаунт заблокирован. Напишите организаторам Академии',
    rejected: 'Заявка на аккаунт отклонена',
  }[variant]
  return (
    <>
      <h1 className="page">Вход</h1>
      <p className="lead">Аккаунт нужен для рассылки и истории билетов. Билет можно взять и без него.</p>
      {variant === 'expired' && <Note>Сессия истекла, войди снова.</Note>}
      <LoginForm error={error} />
      <p className="hint" style={{ marginTop: 12 }}>Одно сообщение на «нет почты» и «неверный пароль» — чтобы нельзя было проверить, кто зарегистрирован.</p>
    </>
  )
}

// ---------- Создать аккаунт: C user ----------
export function Signup({ variant }) {
  if (variant === 'done-pending') {
    return (
      <Empty icon="⏳" title="Заявка на роль «Преподаватель» отправлена"
        action={<Button inline onClick={() => go('home')}>На главную</Button>}>
        Администратор проверит заявку: подтвердит роль, выдаст другую или отклонит. Мы напишем на почту, когда всё будет готово.
        До решения войти нельзя, но билеты на ивенты можно брать уже сейчас.
      </Empty>
    )
  }
  if (variant === 'done-active') {
    return <Empty icon="✓" title="Аккаунт создан" action={<Button inline onClick={() => go('home', 'student')}>К ивентам</Button>}>Ты вошёл. Почта на student.am — ты студент.</Empty>
  }
  const errors = variant === 'errors'
    ? { first_name: 'Обязательное поле', email: 'Эта почта уже зарегистрирована', password: 'Минимум 6 символов' }
    : {}
  const role = variant === 'teacher' ? 'teacher' : 'guest'
  return (
    <>
      <h1 className="page">Создать аккаунт</h1>
      <p className="lead">Будем присылать новые ивенты. Билеты сохранятся в профиле.</p>
      {variant === 'errors' && <FormErrors />}
      <SignupForm errors={errors} role={role} />
    </>
  )
}

// ---------- Забыли пароль (в API пока нет) ----------
export function ForgotPassword({ variant }) {
  return (
    <>
      <BackLink to="login">Ко входу</BackLink>
      <h1 className="page">Восстановить пароль</h1>
      <Note>Письмо со ссылкой приходит в «Почту (демо)». Ссылка одноразовая и живёт 1 час.</Note>
      {variant === 'sent'
        ? <Empty icon="✉" title="Письмо отправлено">Если такая почта есть, придёт ссылка для сброса.</Empty>
        : <><LoginFormEmailOnly /><Button onClick={() => go('forgot', 'sent')}>Отправить ссылку</Button></>}
    </>
  )
}
const LoginFormEmailOnly = () => <div className="field"><label htmlFor="fp">Почта</label><input id="fp" type="email" name="email" /></div>

// ---------- Мои билеты: R registrations ----------
export function Tickets({ variant }) {
  if (variant === 'guest') {
    return (
      <>
        <h1 className="page">Мои билеты</h1>
        <Note>Ты не вошёл. Билет всегда приходит на почту. Найти его можно по коду и почте.</Note>
        <TicketLookupForm />
        <div className="divider" />
        <Button variant="ghost" onClick={() => go('login')}>Войти</Button>
      </>
    )
  }
  if (variant === 'empty') {
    return <><h1 className="page">Мои билеты</h1><Empty icon="▣" title="Билетов пока нет" action={<Button inline onClick={() => go('home')}>Смотреть ивенты</Button>}>Зарегистрируйся на ивент: билет придёт на почту и появится здесь.</Empty></>
  }
  return (
    <>
      <h1 className="page">Мои билеты</h1>
      <p className="lead">Билет всегда дублируется на почту.</p>
      <div className="grid g3">{myTickets.map(t => <TicketCard key={t.id} ticket={t} />)}</div>
    </>
  )
}

// ---------- Найти билет без аккаунта ----------
export const TicketLookup = ({ variant }) => (
  <>
    <BackLink to="tickets" />
    <h1 className="page">Найти билет</h1>
    <TicketLookupForm error={variant === 'error' ? 'Билет не найден. Проверьте код и почту' : null} />
  </>
)

// ---------- Билет (как письмо): R registration ----------
export function TicketScreen({ variant }) {
  const r = variant === 'cancelled' ? registrations.find(x => x.event_id === 9) : variant === 'used' ? registrations.find(x => x.id === 8) : registrations[0]
  const e = eventById(r.event_id)
  return (
    <>
      <BackLink to="tickets">Мои билеты</BackLink>
      <Note>Так выглядит письмо-билет на {r.email}</Note>
      <TicketMail ticket={r} event={e} cancelled={variant === 'cancelled'} used={variant === 'used'} />
      <p className="meta">Покажи QR на входе. Больше ничего не нужно.</p>
      {variant === 'used' && <Button variant="ghost" style={{ marginTop: 12 }} onClick={() => go('feedback', 'create')}>Оценить ивент</Button>}
    </>
  )
}

// ---------- Лента: R posts, C/D like ----------
export function Feed({ variant }) {
  if (variant === 'loading') return <><h1 className="page">Лента</h1><div className="skel block" /><div className="skel block" /></>
  if (variant === 'empty') return <><h1 className="page">Лента</h1><Empty icon="≡" title="Постов пока нет">Здесь появятся новости, анонсы и истории выпускников.</Empty></>
  const student = variant === 'student'
  const list = posts.filter(p => p.status === 'published' && (student || !p.students_only))
  return (
    <>
      <h1 className="page">Лента</h1>
      <p className="lead">Новости организаторов, истории выпускников и анонсы.</p>
      {list.map(p => <PostCard key={p.id} post={p} canLike={student} />)}
    </>
  )
}

// ---------- Письмо после ивента (отправляет СИСТЕМА) ----------
export const AfterMail = () => (
  <>
    <BackLink to="tickets" />
    <Note>Письмо, которое система отправляет пришедшим после ивента</Note>
    <div className="mail">
      <div className="hd">От: Event Hub<br /><b className="subj">Тема: Спасибо, что пришёл!</b></div>
      <h2 className="h2">Спасибо, Давид!</h2>
      <p className="meta" style={{ marginBottom: 14 }}>Это единственное письмо без подписки. Чтобы получать новости постоянно, создай аккаунт.</p>
      <Button onClick={() => go('signup')}>Создать аккаунт</Button>
      <Button variant="ghost" onClick={() => go('feedback', 'create')}>Оценить ивент</Button>
    </div>
    <p className="hint">Кнопки «отписаться» нет по задумке: письмо одно.</p>
  </>
)

// ---------- Отзыв: C / U feedback ----------
export function FeedbackScreen({ variant }) {
  if (variant === 'sent') {
    return <Empty icon="✓" title="Спасибо за отзыв!" action={<Button inline onClick={() => go('home')}>На главную</Button>}>Он поможет сделать следующие ивенты лучше. Отзыв можно изменить в любой момент.</Empty>
  }
  if (variant === 'too-early') {
    return <Empty icon="⏳" title="Отзыв можно оставить после ивента">Ответ сервера: 409. Вернись после «Открытый день: осень».</Empty>
  }
  const edit = variant === 'edit'
  return (
    <>
      <BackLink to="tickets" />
      <h1 className="page">{edit ? 'Твой отзыв' : 'Как прошло?'}</h1>
      <p className="lead">Открытый день: осень</p>
      {edit && <Note>Отзыв можно редактировать без ограничения по времени. Его видят только организаторы.</Note>}
      <FeedbackForm edit={edit} value={edit ? { rating: 4, text: 'Хотелось бы больше практики' } : {}} error={variant === 'error' ? 'Поставь оценку от 1 до 5' : null} />
    </>
  )
}

// ---------- Профиль: R / U / D user ----------
export function Profile({ variant }) {
  if (variant === 'logged-out') {
    return (
      <>
        <h1 className="page">Профиль</h1>
        <Empty icon="○" title="Ты не вошёл">Аккаунт нужен только для постоянной рассылки. Билет можно получить и без него.</Empty>
        <Button onClick={() => go('signup')}>Создать аккаунт</Button>
        <Button variant="ghost" onClick={() => go('login')}>Войти</Button>
      </>
    )
  }
  const u = viewer[variant] || viewer.student
  return (
    <>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
        <Avatar user={u} large />
        <div><h1 className="page" style={{ margin: 0 }}>{fullName(u)}</h1><div className="meta">{u.email}</div></div>
      </div>
      <div style={{ marginBottom: 14 }}>
        <Badge dark={u.role !== 'guest'}>{LABELS.role[u.role]}</Badge>
        <Badge>С {new Date(u.created_at).toLocaleDateString('ru-RU')}</Badge>
      </div>
      {u.role === 'student' && <Note>По почте мы узнали, что ты студент. На главной есть вкладка «Для студентов».</Note>}
      {u.role === 'staff' && <Button onClick={() => go('s-events')}>Открыть панель организатора</Button>}
      {u.role === 'teacher' && <Button onClick={() => go('t-events')}>Мои ивенты и занятия</Button>}
      {u.role === 'admin' && <Button onClick={() => go('a-overview')}>Открыть админку</Button>}
      <Section>Данные</Section>
      <KeyValue k="Телефон">{u.phone || '—'}</KeyValue>
      <Actions>
        <Button size="sm" variant="ghost" onClick={() => go('profile-edit')}>Редактировать профиль</Button>
        <Button size="sm" variant="ghost" onClick={() => go('tickets')}>Мои билеты</Button>
      </Actions>
      <div className="divider" />
      <Button variant="ghost" onClick={() => go('home')}>Выйти</Button>
      <Button variant="danger" onClick={() => go('delete-account')}>Удалить аккаунт</Button>
    </>
  )
}

export function ProfileEdit({ variant }) {
  const errors = variant === 'errors' ? { first_name: 'Обязательное поле' } : {}
  const pwErrors = variant === 'errors' ? { current_password: 'Текущий пароль не подходит' } : {}
  return (
    <>
      <BackLink to="profile">Профиль</BackLink>
      <h1 className="page">Редактировать профиль</h1>
      <ProfileForm user={viewer.student} errors={errors} />
      <Section>Пароль</Section>
      <PasswordForm errors={pwErrors} />
      {variant === 'saved' && <Toast>Сохранено</Toast>}
    </>
  )
}

export function DeleteAccount({ variant }) {
  return (
    <>
      <Profile variant="student" />
      <Modal center title="Удалить аккаунт?">
        <p className="meta" style={{ marginBottom: 12 }}>
          Имя, почта и телефон будут стёрты. Билеты на прошедшие ивенты останутся у организаторов. Это нельзя отменить.
        </p>
        <div style={{ textAlign: 'left' }}>
          <PasswordInput label="Введи пароль для подтверждения" error={variant === 'error' ? 'Пароль не подходит' : undefined} />
        </div>
        <Button>Удалить навсегда</Button>
        <LinkButton onClick={() => go('profile')}>Отмена</LinkButton>
      </Modal>
    </>
  )
}

// ---------- Новый пароль по ссылке из письма: U users (POST /api/auth/reset) ----------
export function ResetPassword({ variant }) {
  return (
    <>
      <h1 className="page">Новый пароль</h1>
      {variant === 'done' ? <Empty icon="✓" title="Пароль изменён">Войдите с новым паролем.</Empty>
        : variant === 'expired' ? <Empty icon="⌛" title="Ссылка недействительна">Ссылка одноразовая и живёт 1 час. Запросите новую.</Empty>
          : <><div className="field"><label htmlFor="np">Новый пароль</label><input id="np" type="password" /><span className="help">Минимум 6 символов</span></div><Button onClick={() => go('reset', 'done')}>Сохранить пароль</Button></>}
    </>
  )
}

// ---------- Подтверждение почты по ссылке: U users (POST /api/auth/verify-email) ----------
export function VerifyEmail({ variant }) {
  return (
    <>
      <h1 className="page">Подтверждение почты</h1>
      {variant === 'expired' ? <Empty icon="⌛" title="Ссылка недействительна">Отправьте письмо ещё раз из профиля.</Empty>
        : <Empty icon="✓" title="Почта подтверждена">david@mail.am подтверждена.</Empty>}
    </>
  )
}

// ---------- Почта (демо): письма, которые «отправил» сервер (GET /api/dev/mail) ----------
const DEMO_MAILS = [
  ['Твой билет — Открытый день: осень', 'Билет', 'david@mail.am'],
  ['Подтвердите почту', 'Подтверждение почты', 'david@mail.am'],
  ['Сброс пароля', 'Сброс пароля', 'anna@student.am'],
]
export function Mailbox({ variant }) {
  return (
    <>
      <h1 className="page">Почта (демо)</h1>
      <Note>Письма не уходят на настоящую почту: сервер кладёт их в таблицу <b>mail_outbox</b>, а сайт показывает их здесь. Инструмент разработки, как Mailpit.</Note>
      {variant === 'empty' ? <Empty icon="✉" title="Писем нет">Запишитесь на ивент, зарегистрируйтесь или нажмите «Забыли пароль» — письмо появится здесь.</Empty>
        : DEMO_MAILS.map(([subj, kind, to]) => <Row key={subj} title={subj} meta={to + ' · только что'} side={<Badge>{kind}</Badge>} />)}
    </>
  )
}