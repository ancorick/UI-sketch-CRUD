// Компоненты отображения данных: бейджи, карточки, строки списков, плитки, таблица, QR.
import { useEffect, useId, useRef, useState } from 'react'
import { LABELS, initials } from '../mock'
import { bezier, MOTION, useDesign } from '../design/DesignContext'

// Число, которое «досчитывает» от 0 до значения (count-up), как в Marketing Hub.
// В сером скетче и при «меньше движения» — сразу показывает значение.
// Экранный диктор всегда читает итоговое число (visually-hidden), анимацию он не видит.
export function CountUp({ value }) {
  const { on, reduced } = useDesign()
  const ref = useRef(null)
  const text = String(value)
  // Считаем только «числовые» значения: '86/120', '80%', '4.0', '255'. Даты и текст показываем как есть.
  const m = text.match(/^(\D{0,2}?)(\d+(?:[.,]\d+)?)([%/\d\s]*)$/)
  useEffect(() => {
    const el = ref.current
    if (!el || !m) return
    if (!on || reduced) { el.textContent = text; return }
    const [, pre, num, post] = m
    const target = parseFloat(num.replace(',', '.'))
    const decimals = (num.split(/[.,]/)[1] || '').length
    const ease = bezier(MOTION.ease.enter)
    let raf = 0
    const start = performance.now()
    const tick = now => {
      const p = Math.min(1, (now - start) / MOTION.duration.counter)
      el.textContent = pre + (target * ease(p)).toFixed(decimals) + post
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on, reduced, text]) // eslint-disable-line react-hooks/exhaustive-deps
  return <><span ref={ref} aria-hidden>{text}</span><span className="visually-hidden">{text}</span></>
}

// Воронка: каждый шаг — полоса от максимума + конверсия от предыдущего шага.
// stages: [[подпись, число]]
export function Funnel({ stages }) {
  const max = Math.max(...stages.map(s => s[1]), 1)
  return (
    <ol className="funnel">
      {stages.map(([label, value], i) => {
        const prev = i ? stages[i - 1][1] : null
        return (
          <li className="funnel__stage" key={label}>
            <span className="funnel__label">{label}</span>
            <span className="funnel__track"><span className="funnel__bar" style={{ width: Math.round((value * 100) / max) + '%' }} /></span>
            <span className="funnel__value"><CountUp value={value} /></span>
            <span className="funnel__conversion">{prev ? `${Math.round((value * 1000) / prev) / 10}% от предыдущего шага` : ''}</span>
          </li>
        )
      })}
    </ol>
  )
}

// Раскрывающийся блок (аккордеон). Кнопка с aria-expanded + панель.
export function Disclosure({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div className="disclosure">
      <button type="button" className="disclosure__trigger" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
        <span>{title}</span>
        <span className="disclosure__chevron" aria-hidden>▾</span>
      </button>
      {open && <div className="disclosure__panel" id={id}><div className="disclosure__inner">{children}</div></div>}
    </div>
  )
}

// tone — смысл бейджа для дизайна v2: good (зелёный), warn (жёлтый), bad (красный).
// В сером скетче tone ни на что не влияет, там работают dark и dash.
export const Badge = ({ dark, dash, tone, children }) => (
  <span className={'badge' + (dark ? ' dark' : '') + (dash ? ' dash' : '')} data-tone={tone}>{children}</span>
)

// Бейдж статуса: тёмный = «всё хорошо», пунктир = «требует внимания», белый = нейтральный.
// kind — ключ из LABELS: user_status, event_status, post_status, registration_status, role, post_type
const GOOD = ['active', 'published']
const WARN = ['pending', 'hidden']
const BAD = ['rejected', 'blocked', 'cancelled', 'deleted']
const toneOf = v => (GOOD.includes(v) ? 'good' : WARN.includes(v) ? 'warn' : BAD.includes(v) ? 'bad' : undefined)
export const StatusBadge = ({ kind, value }) => (
  <Badge dark={GOOD.includes(value)} dash={WARN.includes(value) || BAD.includes(value)} tone={toneOf(value)}>
    {LABELS[kind]?.[value] ?? value}
  </Badge>
)

export const Chip = ({ on, children, ...rest }) => {
  const Tag = rest.onClick ? 'button' : 'span'
  return <Tag type={rest.onClick ? 'button' : undefined} className={'chip' + (on ? ' on' : '')} {...rest}>{children}</Tag>
}

// Карточка. image — подпись заглушки картинки (или false, чтобы без картинки)
export function Card({ image, imageBadges, onClick, children }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="card" onClick={onClick} type={onClick ? 'button' : undefined}>
      {image !== false && image !== undefined && <div className="pic">{imageBadges || image}</div>}
      <div className="body">{children}</div>
    </Tag>
  )
}

// Плитки с цифрами. items: [[число, подпись]]
export const Tiles = ({ items, wide }) => (
  <div className={'tiles' + (wide ? ' t6' : '')}>
    {items.map(([n, l]) => <div className="tile" key={l}><b><CountUp value={n} /></b><span>{l}</span></div>)}
  </div>
)

// Строка списка: [аватар] заголовок / подзаголовок ... действия справа
export const Row = ({ avatar, title, meta, side, children }) => (
  <div className="row">
    {avatar}
    <div className="main">
      <div className="n">{title}</div>
      {meta && <div className="m">{meta}</div>}
      {children}
    </div>
    {side && <div className="side">{side}</div>}
  </div>
)

export const Avatar = ({ user, large }) => <span className={'avatar' + (large ? ' lg' : '')} aria-hidden>{initials(user)}</span>

export const ImageBox = ({ children = 'картинка', big }) => <div className={big ? 'bigpic' : 'pic'}>{children}</div>

export const Progress = ({ value, max }) => (
  <div className="prog" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
    <i style={{ width: (max ? Math.round((value * 100) / max) : 0) + '%' }} />
  </div>
)

export const KeyValue = ({ k, children }) => <div className="kv"><b>{k}:</b> {children}</div>

export const Section = ({ children }) => <div className="sec">{children}</div>

export const Divider = () => <div className="divider" />

// Таблица. columns: [{ key, label, render? }]
export const Table = ({ columns, rows }) => (
  <div className="table-wrap">
    <table className="table">
      <thead><tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id ?? i}>{columns.map(c => <td key={c.key}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}</tr>
        ))}
      </tbody>
    </table>
  </div>
)

// Псевдо-QR из кода билета (в настоящем фронте — библиотека qrcode)
export function Qr({ seed = 'EH' }) {
  const n = 21
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h }
  const finder = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
  const cells = []
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rnd() % 2) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />)
  const F = (ox, oy) => (
    <g key={ox + '-' + oy}>
      <rect x={ox} y={oy} width="7" height="7" fill="#111" />
      <rect x={ox + 1} y={oy + 1} width="5" height="5" fill="#fff" />
      <rect x={ox + 2} y={oy + 2} width="3" height="3" fill="#111" />
    </g>
  )
  return (
    <div className="qrbox">
      <svg role="img" aria-label={'QR-код билета ' + seed} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges">
        <g fill="#111">{cells}</g>{F(0, 0)}{F(n - 7, 0)}{F(0, n - 7)}
      </svg>
    </div>
  )
}
