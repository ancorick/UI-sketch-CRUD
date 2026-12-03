// Состояния и обратная связь: заметка, пусто, загрузка, ошибка, тост, модалка, подтверждение.
// Правило: у КАЖДОГО экрана со списком есть 4 состояния — загрузка, пусто, ошибка, данные.
import { Button, LinkButton } from './Buttons'

export const Note = ({ solid, children }) => <div className={'note' + (solid ? ' solid' : '')}>{children}</div>

export const Empty = ({ icon = '○', title, children, action }) => (
  <div className="empty">
    <span className="ic" aria-hidden>{icon}</span>
    {title && <b>{title}</b>}
    {children && <div>{children}</div>}
    {action && <div style={{ marginTop: 12 }}>{action}</div>}
  </div>
)

// Скелетон: серые полоски на месте будущего контента, пока идёт запрос
export const Skeleton = ({ blocks = 0, lines = 3 }) => (
  <div aria-busy="true" aria-label="Загрузка">
    {Array.from({ length: blocks }, (_, i) => <div className="skel block" key={'b' + i} />)}
    {Array.from({ length: lines }, (_, i) => <div className={'skel' + (i % 3 === 2 ? ' w60' : '')} key={'l' + i} />)}
  </div>
)

export const Spinner = () => <div className="spinner" role="status" aria-label="Загрузка" />

export const ErrorBox = ({ title = 'Не удалось загрузить', children = 'Проверь интернет и попробуй ещё раз.', retry = true }) => (
  <div className="empty" role="alert">
    <span className="ic" aria-hidden>⚠</span>
    <b>{title}</b>
    <div>{children}</div>
    {retry && <div style={{ marginTop: 12 }}><Button inline variant="ghost" size="sm">Повторить</Button></div>}
  </div>
)

// Всплывающее сообщение («Сохранено»). В продукте исчезает через 2–3 секунды.
export const Toast = ({ children }) => <div className="toast" role="status">{children}</div>

// Модалка. center = окно по центру (подтверждения), иначе — лист снизу (формы на телефоне).
export function Modal({ title, center, onClose, children }) {
  return (
    <div className={'scrim' + (center ? ' mid' : '')}>
      <div className={'sheet' + (center ? ' center' : '')} role="dialog" aria-modal="true" aria-label={title}>
        {title && !center && <h2>{title}<button className="x" aria-label="Закрыть" onClick={onClose}>×</button></h2>}
        {title && center && <h2 style={{ justifyContent: 'center' }}>{title}</h2>}
        {children}
      </div>
    </div>
  )
}

// Подтверждение опасного действия. Всегда: что случится + можно ли отменить + кнопка «Отмена».
export const Confirm = ({ title, text = 'Это действие нельзя отменить.', yes = 'Удалить', children }) => (
  <Modal center title={title}>
    <p className="meta" style={{ marginBottom: 14 }}>{text}</p>
    {children}
    <Button>{yes}</Button>
    <LinkButton>Отмена</LinkButton>
  </Modal>
)

export const Tooltip = ({ text, children }) => (
  <span className="tooltip">{children}<span role="tooltip">{text}</span></span>
)
