// Галерея: КАЖДЫЙ базовый компонент во ВСЕХ состояниях. Отсюда видно, из чего собраны экраны.
// Рядом с названием — как компонент вызывается в коде.
import { Fragment } from 'react'
import { events, posts, registrations, users, feedback, auditLog, checklists } from '../mock'
import {
  Actions, Avatar, BackLink, Badge, Button, Checkbox, Chip, Confirm, CountUp, Crumbs, Disclosure, Divider, Dropdown, Empty, ErrorBox,
  FileInput, FormErrors, Funnel, IconButton, ImageBox, KeyValue, LinkButton, MenuList, Modal, Note, Pager, PasswordInput,
  Progress, Qr, RadioGroup, Rating, Row, SearchInput, Section, Segmented, Select, Skeleton, Spinner, StatusBadge,
  Steps, Switch, Table, Tabs, TagsInput, TextArea, TextInput, Tiles, Toast, Tooltip,
} from '../ui'
import { EventCard, PostCard, StaffEventCard, TicketCard } from '../domain/Cards'
import { AuditRow, ChecklistItemRow, FeedbackRow, ModerationRow, RegistrationRow, UserRow } from '../domain/Rows'

const G = ({ name, code, rel, children }) => (
  <div className="gal-item">
    <h3>{name}{code && <code>{code}</code>}</h3>
    <div className={'demo' + (rel ? ' rel' : '')}>{children}</div>
  </div>
)

// Образец цвета: берёт токен дизайна v2. В сером скетче токенов нет — показывается серый запасной цвет.
const Swatch = ({ token, name, use }) => (
  <div className="swatch">
    <span className="swatch__chip" style={{ background: `var(${token}, #d6d6d2)` }} />
    <b>{name}</b>
    <span className="mono meta">{token}</span>
    {use && <span className="meta">{use}</span>}
  </div>
)

const MOTION_TOKENS = [
  { token: '--duration-instant', value: '100 мс', use: 'нажатие, мелкая смена цвета' },
  { token: '--duration-fast', value: '150 мс', use: 'наведение: кнопки, чипы, меню, строки' },
  { token: '--duration-base', value: '200 мс', use: 'подъём карточки, меню, подсказки, смена страницы' },
  { token: '--duration-moderate', value: '250 мс', use: 'диалоги, раскрывающиеся блоки' },
  { token: '--duration-slow', value: '400 мс', use: 'появление секций при прокрутке' },
  { token: '--duration-counter', value: '900 мс', use: 'счётчик и рост полос' },
  { token: '--stagger-step', value: '40 мс', use: 'задержка между соседями (каскад)' },
  { token: '--ease-enter / --ease-exit', value: 'замедление / ускорение', use: 'появление / уход; уход ≈ 70% от появления' },
]

const groups = {
  tokens: (
    <>
      <G name="Цвета бренда" code="--brand-*">
        <div className="swatches">
          <Swatch token="--brand-yellow" name="Жёлтый" use="Главное действие, активное меню, счётчики" />
          <Swatch token="--brand-aqua" name="Бирюзовый" use="Выбор, переключатели, инфо" />
          <Swatch token="--brand-magenta" name="Малиновый" use="Яркие карточки (белый текст)" />
          <Swatch token="--brand-ink" name="Чернила" use="Текст на брендовых заливках" />
        </div>
      </G>
      <G name="Поверхности, текст, статусы" code="--color-*">
        <div className="swatches">
          {['bg', 'surface', 'surface-raised', 'surface-chip', 'border', 'border-strong', 'text', 'text-muted', 'text-subtle', 'success', 'warning', 'danger', 'link']
            .map(t => <Swatch key={t} token={'--color-' + t} name={t} />)}
        </div>
      </G>
      <G name="Шрифт: Manrope + Noto Sans Armenian" code="--font-sans">
        <p className="eyebrow sec" style={{ marginTop: 0 }}>Надпись-метка · 11 bold uppercase</p>
        <h2 className="h2" style={{ fontSize: 28 }}>Заголовок раздела, 28 heavy</h2>
        <h3 style={{ fontSize: 20, margin: '6px 0' }}>Заголовок карточки, 20 bold</h3>
        <p>Основной текст, 16 medium. Подписчики, рассылка, мероприятия.</p>
        <p lang="hy">Բաժանորդներ, նորությունների թերթ, միջոցառումներ։</p>
        <p className="mono">12,480 · AMD 56,395</p>
      </G>
      <G name="Скругления" code="--radius-*">
        <div className="radius-row">
          {[['8', 'теги'], ['12', 'поля'], ['18', 'таблицы'], ['24', 'карточки'], ['999', 'кнопки']].map(([r, l]) => (
            <div key={r} className="radius-demo" style={{ borderRadius: Math.min(+r, 36) }}>{r}<br />{l}</div>
          ))}
        </div>
      </G>
      <G name="Токены движения" code="--duration-* --ease-*">
        <Table rows={MOTION_TOKENS} columns={[
          { key: 'token', label: 'Токен', render: r => <span className="mono">{r.token}</span> },
          { key: 'value', label: 'Значение' },
          { key: 'use', label: 'Где' },
        ]} />
      </G>
    </>
  ),
  motion: (
    <>
      <G name="Наклон + подсветка за курсором" code='data-fx="tilt spot"'>
        <div className="tiles" style={{ gridTemplateColumns: '1fr', marginBottom: 0 }}>
          <div className="tile" data-fx="tilt spot"><b><CountUp value="12480" /></b><span>Наведи мышь и подвигай</span></div>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>Пружина: stiffness 260, damping 26, mass 0.6, максимум 6°. Только для мыши и только на крупных брендовых элементах.</p>
      </G>
      <G name="Подъём при наведении и нажатие" code=".btn:hover / :active">
        <Actions><Button inline>Наведи и нажми</Button><Button inline variant="ghost">Второстепенная</Button></Actions>
        <div style={{ height: 12 }} />
        <EventCard event={events[0]} />
      </G>
      <G name="Счётчик и растущие полосы" code="<CountUp> <Funnel> <Progress>">
        <Tiles items={[[86, 'записались'], [51, 'пришли'], ['59%', 'явка']]} />
        <Funnel stages={[['Записались', 64], ['Пришли', 51], ['Отзыв', 3]]} />
        <Progress value={51} max={64} />
      </G>
      <G name="Раскрывающийся блок" code="<Disclosure>">
        <Disclosure title="Как считается явка?">Явка = пришли / записались. Отменённые билеты не считаются.</Disclosure>
        <div style={{ height: 8 }} />
        <Disclosure title="Открыт по умолчанию" defaultOpen>Стрелка поворачивается на 180° за 250 мс.</Disclosure>
      </G>
      <G name="Главный поиск с радужной рамкой" code="<SearchInput hero>">
        <SearchInput hero placeholder="Найти ивент, человека или пост" />
      </G>
      <G name="Загрузка" code=".skel .spinner">
        <Skeleton blocks={0} lines={3} />
        <Spinner />
      </G>
    </>
  ),
  buttons: (
    <>
      <G name="Кнопки" code="<Button variant size loading disabled>">
        <Button>Основная (primary)</Button>
        <Button variant="ghost">Второстепенная (ghost)</Button>
        <Button variant="danger">Опасное действие (danger)</Button>
        <Button disabled>Недоступна (disabled)</Button>
        <Button loading>Загрузка</Button>
        <Actions><Button size="sm">Маленькая</Button><Button size="sm" variant="ghost">Маленькая ghost</Button><Button size="sm" variant="danger">Удалить</Button></Actions>
      </G>
      <G name="Ссылка, иконка, меню действий" code="<LinkButton> <IconButton> <Dropdown>">
        <LinkButton>Уже есть аккаунт? Войти</LinkButton>
        <Actions>
          <IconButton label="Закрыть">×</IconButton>
          <IconButton label="Поделиться">⇪</IconButton>
          <Dropdown items={['Править', 'Копия', '-', 'Удалить']} />
          <Tooltip text="Подсказка при наведении"><Badge>Tooltip</Badge></Tooltip>
        </Actions>
      </G>
    </>
  ),
  forms: (
    <>
      <G name="Текстовые поля" code="<TextInput label name required error help>">
        <TextInput label="Обычное" name="first_name" />
        <TextInput label="С подсказкой" name="phone" help="Необязательно" />
        <TextInput label="Обязательное" name="email" required />
        <TextInput label="С ошибкой" name="email" value="anna@" error="Нужна почта вида name@mail.am" />
        <TextInput label="Недоступное" name="email" value="anna@student.am" disabled />
        <TextInput label="Число" name="capacity" type="number" value={50} />
        <TextInput label="Дата" name="event_date" type="date" />
        <TextInput label="Время" name="event_time" type="time" />
      </G>
      <G name="Пароль, текст, список" code="<PasswordInput> <TextArea> <Select>">
        <PasswordInput help="Минимум 6 символов" />
        <PasswordInput label="Пароль с ошибкой" error="Пароль не подходит" />
        <TextArea label="Многострочный текст" name="about" />
        <Select label="Выбор из списка" name="role" placeholder="Выбери…" options={[['guest', 'Гость'], ['student', 'Студент']]} />
        <Select label="Список с ошибкой" name="event_id" options={[['1', 'Ивент 1']]} error="Выбери ивент" />
      </G>
      <G name="Флажки, радио, переключатели" code="<Checkbox> <RadioGroup> <Switch>">
        <Checkbox label="Флажок" />
        <Checkbox label="Отмечен" checked />
        <Checkbox label="Недоступен" checked disabled hint="Имя есть в форме всегда" />
        <RadioGroup label="Радио-группа" name="r" value="a" options={[['a', 'Вариант А'], ['b', 'Вариант Б']]} />
        <Switch label="Переключатель (выкл)" hint="Описание настройки" />
        <Switch label="Переключатель (вкл)" checked />
      </G>
      <G name="Сегменты, оценка, поиск, файл, теги" code="<Segmented> <Rating> <SearchInput> <FileInput> <TagsInput>">
        <Segmented value="any" items={[['any', 'Любая'], ['free', 'Бесплатно'], ['paid', 'Платные']]} />
        <Rating value={4} />
        <SearchInput placeholder="Поиск" />
        <FileInput />
        <TagsInput value={['IT', 'карьера']} />
      </G>
      <G name="Ошибки формы, шаги" code="<FormErrors> <Steps>">
        <FormErrors items={['Имя: обязательное поле', 'Почта: уже зарегистрирована']} />
        <Steps total={3} current={2} />
      </G>
    </>
  ),
  display: (
    <>
      <G name="Бейджи статусов" code="<StatusBadge kind value>">
        {['pending', 'active', 'blocked', 'rejected', 'deleted'].map(s => <StatusBadge key={s} kind="user_status" value={s} />)}
        <br />
        {['draft', 'pending', 'published', 'cancelled', 'done'].map(s => <StatusBadge key={s} kind="event_status" value={s} />)}
        <br />
        {['pending', 'published', 'rejected', 'hidden'].map(s => <StatusBadge key={s} kind="post_status" value={s} />)}
        <br />
        <Badge>Обычный</Badge><Badge dark>Тёмный</Badge><Badge dash>Пунктир</Badge>
      </G>
      <G name="Чипы, аватары, ключ-значение" code="<Chip on> <Avatar> <KeyValue>">
        <div className="chips"><Chip>Тег</Chip><Chip on>Выбран</Chip><Chip onClick={() => {}}>♡ 24</Chip></div>
        <Actions><Avatar user={users[0]} /><Avatar user={users[2]} large /></Actions>
        <KeyValue k="Время">12 дек · 18:00</KeyValue>
        <KeyValue k="Адрес">Ереван, Tumo Center</KeyValue>
      </G>
      <G name="Плитки, прогресс, разделитель" code="<Tiles> <Progress> <Divider>">
        <Tiles items={[[86, 'записались'], [51, 'пришли'], ['59%', 'явка']]} />
        <Progress value={2} max={5} />
        <Section>Заголовок секции</Section>
        <Divider />
      </G>
      <G name="Картинка-заглушка и QR" code="<ImageBox> <Qr seed>">
        <ImageBox>картинка ивента</ImageBox>
        <Qr seed="EH-TEST0001" />
      </G>
      <G name="Строка списка" code="<Row avatar title meta side>">
        <Row avatar={<Avatar user={users[0]} />} title="Анна Саакян" meta="anna@student.am" side={<Button size="sm" variant="ghost">Действие</Button>} />
        <Row title="Без аватара" meta="Подзаголовок" />
      </G>
      <G name="Таблица" code="<Table columns rows>">
        <Table rows={users.slice(0, 3)} columns={[{ key: 'first_name', label: 'Имя' }, { key: 'email', label: 'Почта' }, { key: 'role', label: 'Роль' }]} />
      </G>
    </>
  ),
  feedback: (
    <>
      <G name="Заметка" code="<Note solid>">
        <Note>Пунктирная заметка: подсказка или предупреждение.</Note>
        <Note solid><b>Сплошная:</b> важная информация.</Note>
      </G>
      <G name="Пусто / ошибка" code="<Empty> <ErrorBox>">
        <Empty icon="▤" title="Пока пусто">Описание, что здесь появится.</Empty>
        <ErrorBox />
      </G>
      <G name="Загрузка" code="<Skeleton> <Spinner>">
        <Skeleton lines={3} />
        <Spinner />
      </G>
      <G name="Тост (всплывающее сообщение)" code="<Toast>" rel>
        <Toast>Сохранено</Toast>
      </G>
      <G name="Модалка-лист (форма)" code="<Modal title>" rel>
        <Modal title="Заголовок"><TextInput label="Поле" /><Button>Сохранить</Button></Modal>
      </G>
      <G name="Подтверждение" code="<Confirm title text yes>" rel>
        <Confirm title="Удалить?" text="Это действие нельзя отменить." />
      </G>
    </>
  ),
  nav: (
    <>
      <G name="Вкладки" code="<Tabs items value>">
        <Tabs value="a" items={[['a', 'Все'], ['b', 'Для студентов']]} />
        <Tabs value="a" items={[['a', 'Аккаунты', 2], ['b', 'Посты', 1], ['c', 'Ивенты', 0]]} />
      </G>
      <G name="Назад, крошки, страницы" code="<BackLink> <Crumbs> <Pager>">
        <BackLink>Назад</BackLink>
        <Crumbs items={['Админка', 'Люди', 'Анна Саакян']} />
        <Pager page={2} pages={4} />
      </G>
      <G name="Меню-список" code="<MenuList items>">
        <MenuList items={[['s-posts', 'Посты в ленту', 'Новости и анонсы'], ['s-crm', 'Лиды в CRM']]} />
      </G>
    </>
  ),
  domain: (
    <>
      <G name="Карточка ивента (публичная)" code="<EventCard event>"><EventCard event={events[0]} /><EventCard event={events[4]} /></G>
      <G name="Карточка ивента (организатор)" code="<StaffEventCard event admin>"><StaffEventCard event={events[7]} admin /></G>
      <G name="Пост в ленте" code="<PostCard post canLike>"><PostCard post={posts[0]} canLike /></G>
      <G name="Билет в списке" code="<TicketCard ticket>"><TicketCard ticket={{ ...registrations[9], title: 'Хакатон выходного дня', event_date: '2026-12-06', event_time: '10:00', place: 'Академия, зал 3', event_status: 'cancelled' }} /></G>
      <G name="Пользователь (админ)" code="<UserRow user>"><UserRow user={users[4]} /><UserRow user={users[6]} /></G>
      <G name="Участник ивента" code="<RegistrationRow reg>"><RegistrationRow reg={registrations[5]} /><RegistrationRow reg={registrations[2]} /></G>
      <G name="Модерация" code="<ModerationRow kind item>"><ModerationRow kind="user" item={users[5]} /><ModerationRow kind="post" item={posts[5]} /></G>
      <G name="Отзыв, пункт чек-листа, журнал" code="<FeedbackRow> <ChecklistItemRow> <AuditRow>">
        <FeedbackRow fb={feedback[0]} admin />
        <ChecklistItemRow item={checklists[0].items[0]} />
        <ChecklistItemRow item={checklists[0].items[3]} />
        <AuditRow entry={auditLog[0]} />
      </G>
    </>
  ),
}

export function Gallery({ variant = 'all' }) {
  const keys = variant === 'all' ? Object.keys(groups) : [variant]
  return (
    <>
      <h1 className="page">Все компоненты</h1>
      <p className="lead">Базовые блоки, из которых собраны все экраны. Переключатель «Дизайн v2» сверху показывает их в сером скетче или в дизайне.</p>
      <div className="gal">{keys.map(k => <Fragment key={k}>{groups[k]}</Fragment>)}</div>
    </>
  )
}
