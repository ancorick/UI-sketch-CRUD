// =====================================================================
//  Слой движения дизайна v2 (как в Marketing Hub, раздел «Motion»).
//  Включается только вместе с дизайном. Разметку не меняет: работает через data-атрибуты
//  и CSS-переменные, поэтому выключение дизайна убирает и движение.
//
//  Правило из Marketing Hub: движение объясняет изменение.
//  - Появление: секции и карточки мягко всплывают, соседи — каскадом по 40 мс.
//  - Подсветка за курсором и наклон — только на нескольких крупных брендовых элементах.
//  - Внутри таблиц, форм и длинных списков ничего не каскадирует и не наклоняется.
//  - «Меньше движения» → ничего этого нет.
// =====================================================================
import { MOTION } from './DesignContext'

// Группы, дети которых появляются каскадом (карточки, плитки, галерея)
const STAGGER_GROUPS = '.grid, .tiles, .gal'
// Одиночные крупные блоки, которые всплывают при прокрутке
const SINGLE_REVEAL = '.wrap > .split, .wrap > .mail, .wrap > .table-wrap, .wrap > .bar, .wrap > .funnel, .wrap > .about'
// Подсветка за курсором (spotlight) и наклон (tilt)
const SPOT = '.grid > button.card, .split, [data-fx~="spot"]'
const TILT = '.tiles > .tile:first-child, [data-fx~="tilt"]'

export function setupMotion(device, { reduced }) {
  const screen = device.querySelector('.screen')
  if (!screen || reduced) return () => {}
  const cleanups = []

  // ---------- 1. Появление при прокрутке (reveal + stagger) ----------
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      io.unobserve(entry.target)
      const items = entry.target.matches(STAGGER_GROUPS) ? [...entry.target.children] : [entry.target]
      items.forEach(el => el.setAttribute('data-reveal', 'in'))
      // Когда анимация закончилась — убираем атрибуты, чтобы не мешать hover-эффектам
      const total = MOTION.duration.slow + items.length * MOTION.staggerStep + 50
      setTimeout(() => items.forEach(el => { el.removeAttribute('data-reveal'); el.style.removeProperty('--reveal-i') }), total)
    }
  }, { root: screen, rootMargin: '0px 0px -8% 0px' }) // как в Marketing Hub: once, margin -8%

  const prepare = el => { if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '') }
  screen.querySelectorAll(STAGGER_GROUPS).forEach(group => {
    ;[...group.children].forEach((child, i) => { prepare(child); child.style.setProperty('--reveal-i', i) })
    io.observe(group)
  })
  screen.querySelectorAll(SINGLE_REVEAL).forEach(el => { prepare(el); io.observe(el) })
  cleanups.push(() => {
    io.disconnect()
    screen.querySelectorAll('[data-reveal]').forEach(el => { el.removeAttribute('data-reveal'); el.style.removeProperty('--reveal-i') })
  })

  // ---------- 2. Подсветка за курсором + наклон на пружине ----------
  // Только для мыши: на телефоне (палец) эффекта нет — как в Marketing Hub.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    screen.querySelectorAll(SPOT).forEach(el => el.setAttribute('data-spot', ''))
    screen.querySelectorAll(TILT).forEach(el => { el.setAttribute('data-spot', ''); el.setAttribute('data-tilt', '') })

    const springs = new Map() // элемент → { rx, ry, vx, vy, tx, ty }
    let frame = 0
    const { stiffness: k, damping: c, mass: m } = MOTION.pointerSpring

    const step = () => {
      frame = 0
      let moving = false
      const dt = 1 / 60
      for (const [el, s] of springs) {
        // Пружина: a = (-k·(x − цель) − c·v) / m
        s.vx += ((-k * (s.rx - s.tx) - c * s.vx) / m) * dt
        s.vy += ((-k * (s.ry - s.ty) - c * s.vy) / m) * dt
        s.rx += s.vx * dt
        s.ry += s.vy * dt
        el.style.setProperty('--rx', s.rx.toFixed(2) + 'deg')
        el.style.setProperty('--ry', s.ry.toFixed(2) + 'deg')
        const resting = Math.abs(s.rx - s.tx) < 0.01 && Math.abs(s.ry - s.ty) < 0.01 && Math.abs(s.vx) < 0.01 && Math.abs(s.vy) < 0.01
        if (resting && s.tx === 0 && s.ty === 0) springs.delete(el)
        else moving = true
      }
      if (moving) frame = requestAnimationFrame(step)
    }
    const kick = () => { if (!frame) frame = requestAnimationFrame(step) }

    const onMove = e => {
      const el = e.target.closest?.('[data-spot]')
      if (!el || !screen.contains(el)) return
      const r = el.getBoundingClientRect()
      const px = (e.clientX - r.left) / r.width
      const py = (e.clientY - r.top) / r.height
      el.style.setProperty('--spot-x', (px * 100).toFixed(1) + '%')
      el.style.setProperty('--spot-y', (py * 100).toFixed(1) + '%')
      if (el.hasAttribute('data-tilt')) {
        const s = springs.get(el) || { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0 }
        s.ty = (px - 0.5) * 2 * MOTION.tiltMax   // rotateY
        s.tx = -(py - 0.5) * 2 * MOTION.tiltMax  // rotateX
        springs.set(el, s)
        kick()
      }
    }
    const onOut = e => {
      const el = e.target.closest?.('[data-tilt]')
      if (!el || el.contains(e.relatedTarget)) return
      const s = springs.get(el)
      if (s) { s.tx = 0; s.ty = 0; kick() }
    }
    screen.addEventListener('pointermove', onMove)
    screen.addEventListener('pointerout', onOut)
    cleanups.push(() => {
      screen.removeEventListener('pointermove', onMove)
      screen.removeEventListener('pointerout', onOut)
      cancelAnimationFrame(frame)
      screen.querySelectorAll('[data-spot], [data-tilt]').forEach(el => {
        el.removeAttribute('data-spot'); el.removeAttribute('data-tilt')
        ;['--spot-x', '--spot-y', '--rx', '--ry'].forEach(p => el.style.removeProperty(p))
      })
    })
  }

  return () => cleanups.forEach(fn => fn())
}
