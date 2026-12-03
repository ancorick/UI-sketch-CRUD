// Поля форм. Атрибут name = имя поля в API и колонке базы (first_name, event_date, ...).
// Каждое поле умеет: подпись, «обязательное» (*), подсказку, ошибку, disabled.
// Если передан onChange — поле управляемое (value из состояния), иначе просто показывает value.
import { useId, useState } from 'react'

const bind = (value, onChange) =>
  onChange ? { value: value ?? '', onChange: e => onChange(e.target.value) } : { defaultValue: value ?? undefined }

export function Field({ id, label, required, error, help, children }) {
  return (
    <div className={'field' + (error ? ' bad' : '')}>
      {label && <label htmlFor={id}>{label}{required && <span className="req"> *</span>}</label>}
      {children}
      {error ? <span className="err" role="alert">{error}</span> : help && <span className="help">{help}</span>}
    </div>
  )
}

export function TextInput({ label, name, type = 'text', value, onChange, required, error, help, ...rest }) {
  const id = useId()
  return (
    <Field id={id} label={label} required={required} error={error} help={help}>
      <input id={id} name={name} type={type} required={required} aria-invalid={!!error} {...bind(value, onChange)} {...rest} />
    </Field>
  )
}

export function TextArea({ label, name, value, onChange, required, error, help, ...rest }) {
  const id = useId()
  return (
    <Field id={id} label={label} required={required} error={error} help={help}>
      <textarea id={id} name={name} required={required} aria-invalid={!!error} {...bind(value, onChange)} {...rest} />
    </Field>
  )
}

// options: [[value, label], ...]
export function Select({ label, name, options, value, onChange, required, error, help, placeholder, ...rest }) {
  const id = useId()
  return (
    <Field id={id} label={label} required={required} error={error} help={help}>
      <select id={id} name={name} aria-invalid={!!error} {...bind(value, onChange)} {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  )
}

export function PasswordInput({ label = 'Пароль', name = 'password', error, help, required, value, onChange, ...rest }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <Field id={id} label={label} required={required} error={error} help={help}>
      <div className="pass">
        <input id={id} name={name} type={shown ? 'text' : 'password'} autoComplete="current-password" aria-invalid={!!error} {...bind(value, onChange)} {...rest} />
        <button type="button" onClick={() => setShown(s => !s)}>{shown ? 'Скрыть' : 'Показать'}</button>
      </div>
    </Field>
  )
}

export function Checkbox({ label, hint, name, checked, onChange, disabled }) {
  return (
    <label className="chk">
      <input type="checkbox" name={name} disabled={disabled}
        {...(onChange ? { checked: !!checked, onChange: e => onChange(e.target.checked) } : { defaultChecked: !!checked })} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  )
}

// options: [[value, label], ...]
export function RadioGroup({ label, name, options, value, onChange }) {
  return (
    <fieldset className="radio">
      <legend>{label}</legend>
      {options.map(([v, l]) => (
        <label className="chk" key={v}>
          <input type="radio" name={name} value={v}
            {...(onChange ? { checked: value === v, onChange: () => onChange(v) } : { defaultChecked: value === v })} />
          <span>{l}</span>
        </label>
      ))}
    </fieldset>
  )
}

// Переключатель вкл/выкл (для настроек). role="switch" — так его понимает экранный диктор.
export function Switch({ label, hint, name, checked, onChange }) {
  const [own, setOwn] = useState(!!checked)
  const on = onChange ? !!checked : own
  return (
    <button type="button" role="switch" name={name} aria-checked={on} className="switch"
      onClick={() => (onChange ? onChange(!on) : setOwn(!on))}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <span className="knob" aria-hidden />
    </button>
  )
}

// Сегменты: выбор одного из нескольких (Любая / Бесплатно / Платные). items: [[value, label]]
export function Segmented({ items, value, onChange }) {
  const [own, setOwn] = useState(value)
  const cur = onChange ? value : own
  return (
    <div className="seg" role="group">
      {items.map(([v, l]) => (
        <button type="button" key={String(v)} aria-pressed={cur === v} onClick={() => (onChange ? onChange(v) : setOwn(v))}>{l}</button>
      ))}
    </div>
  )
}

// Оценка 1–5 (поле rating)
export function Rating({ value, onChange }) {
  const [own, setOwn] = useState(value || 0)
  const cur = onChange ? value : own
  return (
    <div className="stars" role="group" aria-label="Оценка от 1 до 5">
      {[1, 2, 3, 4, 5].map(i => (
        <button type="button" key={i} aria-pressed={cur === i}
          onClick={() => (onChange ? onChange(i) : setOwn(i))}>{i}</button>
      ))}
    </div>
  )
}

// hero — главный поиск страницы: в дизайне v2 получает радужную рамку и свечение (как в Marketing Hub).
// Обычный поиск (в списках) остаётся спокойным.
export function SearchInput({ placeholder = 'Поиск', value, onChange, name = 'q', hero }) {
  const box = (
    <div className={'search' + (hero ? ' search--hero' : '')}>
      <span className="search__icon" aria-hidden>⌕</span>
      <input type="search" name={name} placeholder={placeholder} aria-label={placeholder} {...bind(value, onChange)} />
    </div>
  )
  return hero ? <div className="search-shell">{box}</div> : box
}

// Загрузка картинки (cover_url). В скетче — только место под неё.
export const FileInput = ({ label = 'Обложка', hint = 'JPG или PNG до 5 МБ' }) => (
  <div className="upload" role="button" tabIndex={0}>
    <span>⬆ {label}</span>
    <small>Перетащи файл сюда или нажми, чтобы выбрать. {hint}</small>
  </div>
)

// Теги через запятую + предпросмотр чипами (поле tags: TEXT[])
export function TagsInput({ label = 'Теги (через запятую)', name = 'tags', value = [] }) {
  const [text, setText] = useState(value.join(', '))
  const tags = text.split(',').map(t => t.trim()).filter(Boolean)
  return (
    <>
      <TextInput label={label} name={name} value={text} onChange={setText} help="Помогают найти ивент в поиске" />
      <div className="tagsprev">{tags.map(t => <span className="chip" key={t}>{t}</span>)}</div>
    </>
  )
}

// Сводка ошибок над формой — когда сервер вернул 400 с { fields: {...} }
export const FormErrors = ({ title = 'Проверьте поля формы', items }) => (
  <div className="form-errors" role="alert">
    <b>⚠ {title}</b>
    {items && <ul style={{ paddingLeft: 18 }}>{items.map(i => <li key={i}>{i}</li>)}</ul>}
  </div>
)
