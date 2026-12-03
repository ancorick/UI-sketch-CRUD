// Навигация: шапка, нижнее меню (на десктопе — под шапкой), вкладки, «назад», крошки, пагинация, меню.
import { go } from '../nav'
import { settings } from '../mock'

// Пункты меню для каждой «зоны» приложения: [id экрана, иконка, подпись]
export const NAV = {
  public: [['home', '⌂', 'События'], ['search', '⌕', 'Поиск'], ['feed', '≡', 'Лента'], ['tickets', '▣', 'Билеты'], ['profile', '○', 'Профиль']],
  // Преподаватель: только свои ивенты, их участники и вход. Посты, CRM, письма — нет (это работа организатора).
  teacher: [['t-events', '▤', 'Мои ивенты'], ['s-attendees', '☰', 'Участники'], ['s-door', '⌖', 'Проход'], ['home', '⌂', 'На сайт']],
  staff: [['s-events', '▤', 'Ивенты'], ['s-attendees', '☰', 'Участники'], ['s-door', '⌖', 'Проход'], ['s-templates', '✉', 'Письма'], ['s-more', '⋯', 'Ещё']],
  admin: [['a-overview', '▦', 'Обзор'], ['a-moderation', '◎', 'Модерация'], ['a-users', '☺', 'Люди'], ['a-events', '▤', 'Ивенты'], ['a-content', '≡', 'Контент'], ['a-settings', '⚙', 'Настройки']],
}

export function AppHeader({ area, user }) {
  const brand = settings.brand
  if (area === 'admin') {
    return (
      <header className="top">
        <button className="logo" onClick={() => go('a-overview')}>{brand}<small>EVENT HUB · АДМИНКА</small></button>
        <div className="hr"><button className="pill line" onClick={() => go('s-events')}>Панель</button><button className="pill" onClick={() => go('home')}>На сайт</button></div>
      </header>
    )
  }
  if (area === 'teacher') {
    return (
      <header className="top">
        <button className="logo" onClick={() => go('t-events')}>{brand}<small>EVENT HUB · ПРЕПОДАВАТЕЛЬ</small></button>
        <div className="hr"><button className="pill line" onClick={() => go('t-event-form', 'teacher')}>+ Новое занятие</button><button className="pill" onClick={() => go('home', 'teacher')}>На сайт</button></div>
      </header>
    )
  }
  if (area === 'staff') {
    return (
      <header className="top">
        <button className="logo" onClick={() => go('s-events')}>{brand}<small>EVENT HUB · ОРГАНИЗАТОР</small></button>
        <div className="hr">
          {user?.role === 'admin' && <button className="pill line" onClick={() => go('a-overview')}>Админка</button>}
          <button className="pill" onClick={() => go('home')}>На сайт</button>
        </div>
      </header>
    )
  }
  return (
    <header className="top">
      <button className="logo" onClick={() => go('home')}>{brand}<small>EVENT HUB</small></button>
      <div className="hr">
        {user ? (
          <>
            {user.role === 'admin' && <button className="pill line" onClick={() => go('a-overview')}>Админка</button>}
            {user.role === 'staff' && <button className="pill line" onClick={() => go('s-events')}>Панель</button>}
            {user.role === 'teacher' && <button className="pill line" onClick={() => go('t-events')}>Мои ивенты</button>}
            <button className="pill" onClick={() => go('profile')}>{user.first_name}</button>
          </>
        ) : (
          <button className="pill" onClick={() => go('login')}>Войти</button>
        )}
      </div>
    </header>
  )
}

export function BottomNav({ area, current }) {
  return (
    <nav className="nav" aria-label="Разделы">
      {NAV[area].map(([id, icon, label]) => (
        <button key={id} aria-current={current === id ? 'page' : undefined} onClick={() => go(id)}>
          <b aria-hidden>{icon}</b>{label}
        </button>
      ))}
    </nav>
  )
}

// Вкладки. items: [[value, label, count?]]
export const Tabs = ({ items, value, onChange }) => (
  <div className="tabs" role="tablist">
    {items.map(([v, l, count]) => (
      <button key={v} role="tab" className="tab" aria-selected={value === v} onClick={() => onChange?.(v)}>
        {l}{count !== undefined && <span className="count">{count}</span>}
      </button>
    ))}
  </div>
)

export const BackLink = ({ to, children = 'Назад' }) => (
  <button className="back" onClick={() => to && go(to)}>← {children}</button>
)

// Хлебные крошки: ['Админка', 'Люди', 'Анна Саакян']
export const Crumbs = ({ items }) => (
  <nav className="crumbs" aria-label="Путь">
    {items.map((x, i) => (i === items.length - 1 ? <b key={x}>{x}</b> : <span key={x}>{x} /</span>))}
  </nav>
)

export const Pager = ({ page = 1, pages = 5 }) => (
  <nav className="pager" aria-label="Страницы">
    <button aria-label="Назад">‹</button>
    {Array.from({ length: pages }, (_, i) => <button key={i} aria-current={page === i + 1 ? 'page' : undefined}>{i + 1}</button>)}
    <button aria-label="Вперёд">›</button>
  </nav>
)

// Меню-список (экран «Ещё»). items: [[id, title, subtitle]]
export const MenuList = ({ items }) => (
  <div className="menu">
    {items.map(([id, t, s]) => (
      <button key={id} onClick={() => go(id)}><span>{t}{s && <small>{s}</small>}</span><span aria-hidden>›</span></button>
    ))}
  </div>
)

// Выпадающее меню действий «⋯». items: [label] или '-' для разделителя
export const Dropdown = ({ label = '⋯', items }) => (
  <details className="dropdown">
    <summary className="icon-btn" aria-label="Действия">{label}</summary>
    <div className="dd">
      {items.map((x, i) => (x === '-' ? <hr key={i} /> : <button key={x} type="button">{x}</button>))}
    </div>
  </details>
)

// Шаги многошаговой формы
export const Steps = ({ total, current }) => (
  <div className="steps" aria-label={`Шаг ${current} из ${total}`}>
    {Array.from({ length: total }, (_, i) => <span key={i} className={i < current ? 'on' : ''} />)}
  </div>
)
