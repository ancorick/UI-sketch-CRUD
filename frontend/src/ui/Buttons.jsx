// Кнопки. Варианты: primary (по умолчанию, чёрная), ghost (обводка), danger (пунктир — опасное действие).
// Состояния: обычное, disabled, loading.
export function Button({ variant = 'primary', size, inline, loading, disabled, children, ...rest }) {
  const cls = ['btn', variant !== 'primary' && variant, size === 'sm' && 'sm', inline && 'inline'].filter(Boolean).join(' ')
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? 'Подождите…' : children}
    </button>
  )
}

// Текстовая ссылка-кнопка («Уже есть аккаунт? Войти»)
export const LinkButton = ({ children, ...rest }) => (
  <button type="button" className="link" {...rest}>{children}</button>
)

// Квадратная кнопка-иконка. aria-label обязателен: иконку не прочитает экранный диктор.
export const IconButton = ({ label, children, ...rest }) => (
  <button type="button" className="icon-btn" aria-label={label} title={label} {...rest}>{children}</button>
)

// Плавающая кнопка поверх экрана
export const Fab = ({ children, ...rest }) => (
  <button type="button" className="fab" {...rest}>{children}</button>
)

// Ряд кнопок
export const Actions = ({ split, children }) => <div className={'acts' + (split ? ' split' : '')}>{children}</div>
