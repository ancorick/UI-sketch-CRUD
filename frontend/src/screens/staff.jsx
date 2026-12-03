// Экраны организатора (staff). Админ видит их тоже — у него есть все права организатора.
import { useState } from 'react'
import { go } from '../nav'
import { checklists, eventById, events, feedback, isMine, LABELS, posts, registrations, settings, templates, viewer } from '../mock'
import {
  Actions, BackLink, Badge, Button, Chip, Empty, FormErrors, Funnel, MenuList, Modal, Note, Progress, Row,
  SearchInput, Section, Segmented, Select, Skeleton, StatusBadge, TextInput, Tiles, Toast,
} from '../ui'
import { EmailPreview, StaffEventCard } from '../domain/Cards'
import { ChecklistItemRow, FeedbackRow, PostManageRow, RegistrationRow } from '../domain/Rows'
import { EventForm, PostForm, ReasonForm, TemplateForm } from '../domain/Forms'

const eventOptions = events.filter(e => e.status !== 'draft').map(e => [e.id, e.title])
const sum = (list, key) => list.reduce((s, x) => s + x[key], 0)

// ---------- Список ивентов: R events (manage) ----------
export function SEvents({ variant }) {
  const statuses = [['all', 'Все'], ['mine', '★ Мои'], ['draft', 'Черновики'], ['pending', 'На проверке'], ['published', 'Опубликованы'], ['done', 'Прошли'], ['cancelled', 'Отменены']]
  const [tab, setTab] = useState(variant === 'drafts' ? 'draft' : variant === 'mine' ? 'mine' : 'all')
  const me = viewer.staff
  const list = events.filter(e => tab === 'all' || (tab === 'mine' ? isMine(e, me) : e.status === tab))
  return (
    <>
      <h1 className="page">Ивенты</h1>
      <Tiles items={[[events.length, 'ивентов'], [sum(events, 'registered_count'), 'записей'], [sum(events, 'checked_in_count'), 'пришли']]} />
      <Button onClick={() => go('s-event-form', 'new')}>+ Создать ивент</Button>
      <Section>Статус</Section>
      <Segmented value={tab} onChange={setTab} items={statuses} />
      {variant === 'loading' ? <Skeleton blocks={2} lines={0} />
        : variant === 'empty' ? <Empty icon="▤" title="Ивентов пока нет" action={<Button inline onClick={() => go('s-event-form', 'new')}>Создать первый</Button>}>Создай ивент — он сохранится черновиком.</Empty>
          : (
            <div className="grid g3">
              {list.map(e => <StaffEventCard key={e.id} event={e} mine={isMine(e, me)} />)}
              {!list.length && <Empty>В этом статусе ивентов нет.</Empty>}
            </div>
          )}
    </>
  )
}

// ---------- Создать / править ивент: C / U / D event ----------
export function SEventForm({ variant }) {
  const teacher = variant === 'teacher' || variant === 'teacher-edit'   // форму открыл преподаватель
  const isNew = variant === 'new' || variant === 'errors' || variant === 'teacher'
  const blank = { kind: teacher ? 'lesson' : 'event', title: '', about: '', event_date: '', event_time: '', place: '', is_online: false, price: 0, capacity: teacher ? 25 : settings.default_capacity, students_only: teacher, tags: [], ask_phone: false, ask_source: false, status: 'draft' }
  const e = isNew ? blank
    : variant === 'teacher-edit' ? eventById(12)                         // своё занятие, которое админ вернул на доработку
      : variant === 'rejected' ? { ...eventById(8), status: 'draft', review_note: 'Добавьте описание: что будет на мастер-классе и что взять с собой' }
        : eventById(1)
  const errors = variant === 'errors' ? { title: 'Введи название', event_date: 'Выбери дату', place: 'Укажи место или «Онлайн»', capacity: 'Минимум 1 место' } : {}
  // Преподаватель публикует только через проверку админа; организатор — если включено в настройках
  const submitLabel = teacher || settings.require_event_approval ? 'Отправить на проверку админу' : 'Опубликовать'
  return (
    <>
      <BackLink to={teacher ? 't-events' : 's-events'}>{teacher ? 'Мои ивенты' : 'Ивенты'}</BackLink>
      <h1 className="page">{isNew ? (teacher ? 'Новое занятие' : 'Новый ивент') : 'Правка ивента'}</h1>
      <div style={{ marginBottom: 10 }}>
        <StatusBadge kind="event_status" value={e.status} />
        {teacher && <Badge tone="good">★ Мой ивент</Badge>}
      </div>
      {isNew && <Note>Сохраняется черновиком — его видите только вы. Студенты увидят после того, как админ одобрит.</Note>}
      {e.review_note && <Note><b>Админ вернул на доработку:</b> {e.review_note}. Исправьте и отправьте снова.</Note>}
      {variant === 'errors' && <FormErrors title="Чтобы отправить, заполни поля" items={['Название', 'Дата', 'Место', 'Вместимость']} />}
      <EventForm event={e} errors={errors} />
      <Actions split>
        <Button variant="ghost">Сохранить черновик</Button>
        <Button onClick={() => teacher && go('t-events', 'submitted')}>{submitLabel}</Button>
      </Actions>
      <p className="hint" style={{ marginTop: 10 }}>Путь ивента: черновик → на проверке → опубликован. Если админ вернёт — снова черновик с комментарием.</p>
      {!isNew && (
        <>
          <Section>Опасная зона</Section>
          <Row title="Отменить ивент" meta="Билеты останутся с пометкой «ивент отменён», гостям уйдёт письмо"
            side={<Button size="sm" variant="danger" onClick={() => go('s-event-form', 'cancel')}>Отменить</Button>} />
          <Row title="Удалить ивент" meta="Только если никто не записался"
            side={<Button size="sm" variant="danger" onClick={() => go('s-event-form', 'delete-blocked')}>Удалить</Button>} />
        </>
      )}
      {variant === 'cancel' && (
        <Modal center title="Отменить ивент?">
          <p className="meta" style={{ marginBottom: 12 }}>На ивент записались 86 человек. Билеты останутся с пометкой «ивент отменён», всем уйдёт письмо.</p>
          <div style={{ textAlign: 'left' }}><ReasonForm label="Причина отмены" yes="Отменить ивент" help="Попадёт в письмо гостям" /></div>
        </Modal>
      )}
      {variant === 'delete-blocked' && (
        <Modal center title="Удалить нельзя">
          <p className="meta" style={{ marginBottom: 14 }}>На ивент уже записались 86 человек. Используй «Отменить ивент» (ответ сервера: 409).</p>
          <Button onClick={() => go('s-event-form', 'edit')}>Понятно</Button>
        </Modal>
      )}
    </>
  )
}

// ---------- Кабинет преподавателя «Мои ивенты»: R events (manage, только свои) ----------
// API: GET /api/events/manage — преподавателю сервер всегда отдаёт только его ивенты.
export function TEvents({ variant }) {
  const me = viewer.teacher
  const mine = variant === 'empty' ? [] : events.filter(e => isMine(e, me))
  const [tab, setTab] = useState('all')
  const list = mine.filter(e => tab === 'all' || e.status === tab)
  const count = s => mine.filter(e => e.status === s).length
  return (
    <>
      <h1 className="page">Мои ивенты</h1>
      <p className="lead">Занятия, консультации и мероприятия, которые вы проводите. Студенты видят их после одобрения админом.</p>
      <Tiles items={[[mine.length, 'всего'], [count('pending'), 'на проверке'], [count('published'), 'опубликовано']]} />
      <Button onClick={() => go('t-event-form', 'teacher')}>+ Новое занятие или ивент</Button>
      <Section>Статус</Section>
      <Segmented value={tab} onChange={setTab} items={[
        ['all', 'Все'], ['draft', `Черновики (${count('draft')})`], ['pending', `На проверке (${count('pending')})`], ['published', `Опубликованы (${count('published')})`],
      ]} />
      {mine.some(e => e.review_note && e.status === 'draft') && (
        <Note><b>Админ вернул 1 ивент на доработку.</b> Откройте его, исправьте и отправьте снова.</Note>
      )}
      <div className="grid g3">
        {list.map(e => <StaffEventCard key={e.id} event={e} mine teacher />)}
        {!list.length && <Empty icon="▤" title="Здесь пока пусто" action={<Button inline onClick={() => go('t-event-form', 'teacher')}>Создать первое занятие</Button>}>Создайте занятие для своих студентов — оно сохранится черновиком.</Empty>}
      </div>
      {variant === 'submitted' && <Toast>Отправлено на проверку админу</Toast>}
    </>
  )
}

// ---------- Статистика ивента (только staff/admin) ----------
export function SEventStats() {
  const e = eventById(6)
  return (
    <>
      <BackLink to="s-events">Ивенты</BackLink>
      <h1 className="page">Статистика</h1>
      <p className="lead">{e.title}</p>
      <Tiles items={[[`${e.registered_count}/${e.capacity}`, 'записались'], [e.checked_in_count, 'пришли'], ['80%', 'явка']]} />
      <Section>Заполненность</Section>
      <Progress value={e.registered_count} max={e.capacity} />
      <Section>Воронка: от записи до лида</Section>
      <Funnel stages={[['Записались', 64], ['Пришли', 51], ['Оставили отзыв', 3], ['Переданы в CRM', 1]]} />
      <Tiles items={[[0, 'аннулировано'], [1, 'в CRM'], ['4.0', 'средняя оценка']]} />
      <Note>Эти цифры видят только организатор и админ. Гостям статистику не показываем.</Note>
      <Actions><Button size="sm" variant="ghost" onClick={() => go('s-attendees')}>Участники</Button><Button size="sm" variant="ghost" onClick={() => go('s-feedback')}>Отзывы</Button></Actions>
    </>
  )
}

// ---------- Участники: R / U registrations ----------
export function SAttendees({ variant }) {
  const all = registrations.filter(r => r.event_id === 6)
  const list = variant === 'search-empty' ? [] : variant === 'none' ? [] : all
  const came = all.filter(r => r.checked_in_at).length
  return (
    <>
      <h1 className="page">Участники</h1>
      <Select label="Ивент" name="event_id" value={6} options={eventOptions} />
      {variant !== 'none' && <Tiles items={[[all.length, 'записались'], [came, 'пришли'], [Math.round((came * 100) / all.length) + '%', 'явка']]} />}
      <SearchInput placeholder="Поиск по имени или почте" value={variant === 'search-empty' ? 'Ашот' : ''} />
      {variant === 'loading' ? <Skeleton lines={6} /> : list.map(r => <RegistrationRow key={r.id} reg={r} />)}
      {variant === 'search-empty' && <Empty>Никого не нашли по запросу «Ашот».</Empty>}
      {variant === 'none' && <Empty icon="☰" title="Пока никто не записался">Поделись ссылкой на ивент в ленте.</Empty>}
      {variant !== 'none' && (
        <Actions>
          <Button size="sm" variant="ghost">Скопировать список</Button>
          <Button size="sm" variant="ghost">Экспорт CSV</Button>
          <Button size="sm" variant="ghost">Пришедших в CRM</Button>
        </Actions>
      )}
      {variant === 'edit' && (
        <Modal title="Исправить данные участника">
          <TextInput label="Имя" name="first_name" value="Тигран" required />
          <TextInput label="Фамилия" name="last_name" value="Пашинян" required />
          <TextInput label="Телефон" name="phone" type="tel" />
          <TextInput label="Откуда узнал(а)" name="source" />
          <Note>Почту не меняем: по ней билет и QR.</Note>
          <Button>Сохранить</Button>
        </Modal>
      )}
    </>
  )
}

// ---------- Вход на ивент (сканер): U registration.checked_in_at ----------
export function SDoor({ variant }) {
  const result = {
    ok: ['ok', '✓ Тигран Пашинян: пускаем'],
    used: ['no', 'Билет уже использован (Тигран Пашинян)'],
    'other-event': ['no', 'Билет на другой ивент: «Как попасть в IT без диплома»'],
    'not-found': ['no', 'Билет не найден'],
    cancelled: ['no', 'Билет аннулирован'],
  }[variant]
  return (
    <>
      <h1 className="page">Проход</h1>
      <p className="lead">Экран человека у двери. Он видит только имя и «пускаем». Статистика копится сама.</p>
      <Select label="Ивент" name="event_id" value={6} options={eventOptions} />
      <div className="cam" aria-label="Камера">камера</div>
      <TextInput label="Или введи код вручную" name="code" placeholder="EH-XXXXXXXX" />
      <div className={'res' + (result ? ' ' + result[0] : '')} role="status">{result ? result[1] : 'Наведи камеру на QR гостя'}</div>
      <Button>Сканировать</Button>
      <Section>Последние</Section>
      <Row title="Давид Оганесян" meta="11:12" />
      <Row title="Тигран Пашинян" meta="11:07" />
    </>
  )
}

// ---------- Шаблоны писем: R / U email_templates ----------
export function STemplates({ variant }) {
  const key = ['confirm', 'remind', 'after'].includes(variant) ? variant : 'confirm'
  const t = templates.find(x => x.key === key)
  return (
    <>
      <h1 className="page">Письма</h1>
      <p className="lead">Три письма, которые уходят гостю. Правь текст и смотри предпросмотр.</p>
      <Segmented value={key} onChange={v => go('s-templates', v)} items={Object.entries(LABELS.template_key)} />
      {key === 'confirm' && <Note>Это письмо всегда содержит QR, время и адрес. Их править не нужно.</Note>}
      {key === 'after' && <Note>Единственное письмо без подписки. Кнопки «отписаться» нет по задумке.</Note>}
      <TemplateForm key={key} template={t} />
      <Section>Предпросмотр</Section>
      <EmailPreview template={t} event={eventById(1)} />
      <Actions><Button size="sm" variant="ghost" onClick={() => go('s-templates', 'test-sent')}>Отправить тест себе</Button></Actions>
      <p className="hint" style={{ marginTop: 12 }}>Создать или удалить письмо нельзя нарочно: их ровно три.</p>
      {variant === 'test-sent' && <Toast>Тест «отправлен» на staff@picsart.academy (демо)</Toast>}
    </>
  )
}

// ---------- Ещё ----------
export const SMore = () => (
  <>
    <h1 className="page">Ещё</h1>
    <MenuList items={[
      ['s-posts', 'Посты в ленту', 'Новости, анонсы и истории'],
      ['s-crm', 'Лиды в Navigator CRM', 'Кого из гостей передать в CRM'],
      ['s-feedback', 'Отзывы после ивентов', 'Оценки и комментарии гостей'],
      ['s-checklists', 'Чек-листы', 'Выпускной, визиты партнёров'],
      ['home', 'Открыть сайт для гостей', 'Как видит человек с улицы'],
    ]} />
  </>
)

// ---------- Посты: R posts (manage) ----------
export function SPosts({ variant }) {
  const [tab, setTab] = useState('all')
  const list = variant === 'empty' ? [] : posts.filter(p => tab === 'all' || p.status === tab)
  return (
    <>
      <BackLink to="s-more">Ещё</BackLink>
      <h1 className="page">Посты в ленту</h1>
      <p className="lead">Новость, анонс или история: её увидят гости и студенты.</p>
      <Button onClick={() => go('s-post-form', 'new')}>+ Новый пост</Button>
      <Section>Статус</Section>
      <Segmented value={tab} onChange={setTab} items={[['all', 'Все'], ['pending', 'На модерации'], ['published', 'Опубликованы'], ['rejected', 'Отклонены']]} />
      {list.map(p => <PostManageRow key={p.id} post={p} />)}
      {!list.length && <Empty icon="≡" title="Постов нет">Напиши первый анонс.</Empty>}
      <Button variant="ghost" onClick={() => go('feed')}>Посмотреть ленту глазами гостя</Button>
    </>
  )
}

// ---------- Новый пост / правка: C / U post ----------
export function SPostForm({ variant }) {
  const post = variant === 'edit' ? posts[0] : variant === 'rejected' ? posts.find(p => p.status === 'rejected') : {}
  return (
    <>
      <BackLink to="s-posts">Посты</BackLink>
      <h1 className="page">{post.id ? 'Правка поста' : 'Новый пост'}</h1>
      {post.status && <div style={{ marginBottom: 10 }}><StatusBadge kind="post_status" value={post.status} /></div>}
      {post.review_note && <Note><b>Модератор:</b> {post.review_note}. Исправь и сохрани — пост снова уйдёт на проверку.</Note>}
      {variant === 'edit' && settings.require_post_approval && <Note>После правки опубликованный пост снова уйдёт на модерацию.</Note>}
      {variant === 'errors' && <FormErrors items={['Текст поста: обязательное поле']} />}
      <PostForm post={post} errors={variant === 'errors' ? { text: 'Напиши текст поста' } : {}} />
    </>
  )
}

// ---------- Отзывы: R feedback ----------
export function SFeedback({ variant }) {
  const list = variant === 'empty' ? [] : feedback
  const avg = list.length ? (list.reduce((s, f) => s + f.rating, 0) / list.length).toFixed(1) : '–'
  return (
    <>
      <BackLink to="s-more">Ещё</BackLink>
      <h1 className="page">Отзывы</h1>
      <Note>Отзывы видят только организаторы и админ. Удалить может только админ.</Note>
      <Tiles items={[[avg, 'средняя оценка'], [list.length, 'отзывов'], ['5', 'макс.']]} />
      <Select label="Ивент" name="event_id" placeholder="Все ивенты" options={eventOptions} />
      {list.map(f => <FeedbackRow key={f.id} fb={f} />)}
      {!list.length && <Empty icon="★" title="Отзывов пока нет">Письмо с просьбой оценить уходит после ивента.</Empty>}
      <Button variant="ghost" onClick={() => go('feedback', 'create')}>Посмотреть форму глазами гостя</Button>
    </>
  )
}

// ---------- CRM: U registrations.crm_sent_at ----------
export function SCrm({ variant }) {
  const came = registrations.filter(r => r.checked_in_at)
  const ready = variant === 'empty' ? [] : came.filter(r => !r.crm_sent_at)
  const sent = came.filter(r => r.crm_sent_at)
  return (
    <>
      <BackLink to="s-more">Ещё</BackLink>
      <h1 className="page">Лиды в CRM</h1>
      <Note>Демо: так выглядит передача в Navigator CRM. Передаём только тех, кто пришёл.</Note>
      <Section>Готовы к передаче ({ready.length})</Section>
      {ready.map(r => <Row key={r.id} title={`${r.first_name} ${r.last_name}`} meta={eventById(r.event_id).title} side={<Button size="sm">В CRM</Button>} />)}
      {!ready.length && <Empty>Нет пришедших, которых ещё не передали.</Empty>}
      {ready.length > 1 && <Button variant="ghost">Передать всех ({ready.length})</Button>}
      <Section>Уже в CRM ({sent.length})</Section>
      {sent.map(r => <Row key={r.id} title={`${r.first_name} ${r.last_name}`} meta={r.email} side={<Chip on>Лид создан</Chip>} />)}
    </>
  )
}

// ---------- Чек-листы: CRUD checklists ----------
export function SChecklists({ variant }) {
  return (
    <>
      <BackLink to="s-more">Ещё</BackLink>
      <h1 className="page">Чек-листы</h1>
      {checklists.map(c => (
        <button key={c.id} className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('s-checklist')}>
          <div className="main">
            <div className="n">{c.title}</div>
            <div className="m">Готово {c.items_done} из {c.items_total}</div>
            <Progress value={c.items_done} max={c.items_total} />
          </div>
          <span aria-hidden>›</span>
        </button>
      ))}
      <Section>Новый чек-лист</Section>
      <TextInput label="Название" name="title" error={variant === 'error' ? 'Обязательное поле' : undefined} />
      <TextInput label="Описание" name="description" />
      <Button>Создать</Button>
    </>
  )
}

// ---------- Один чек-лист: R + CRUD checklist_items ----------
export function SChecklist({ variant }) {
  const c = checklists[0]
  return (
    <>
      <BackLink to="s-checklists">Чек-листы</BackLink>
      <h1 className="page">{c.title}</h1>
      <p className="lead">Готово {c.items_done} из {c.items_total}</p>
      <Progress value={c.items_done} max={c.items_total} />
      {c.items.map(i => <ChecklistItemRow key={i.id} item={i} />)}
      <TextInput label="Новый пункт" name="text" error={variant === 'add-error' ? 'Введи текст' : undefined} />
      <Button>Добавить пункт</Button>
      <Section>Опасная зона</Section>
      <Actions><Button size="sm" variant="ghost">Переименовать</Button><Button size="sm" variant="danger" onClick={() => go('s-checklist', 'delete')}>Удалить чек-лист</Button></Actions>
      {variant === 'delete' && (
        <Modal center title="Удалить чек-лист?">
          <p className="meta" style={{ marginBottom: 14 }}>Вместе с ним удалятся все {c.items_total} пунктов.</p>
          <Button>Удалить</Button>
          <Button variant="ghost" onClick={() => go('s-checklist')}>Отмена</Button>
        </Modal>
      )}
    </>
  )
}
