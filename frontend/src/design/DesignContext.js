// Контекст дизайна: компоненты узнают, включён ли дизайн v2 и нужно ли уменьшить движение.
// В сером скетче on = false — компоненты ведут себя статично (например, CountUp сразу показывает число).
import { createContext, useContext } from 'react'

export const DesignContext = createContext({ on: false, reduced: false, theme: 'dark' })
export const useDesign = () => useContext(DesignContext)

// Токены движения — те же значения, что в Marketing Hub (src/ui/motion: Q, $, gc, _c)
export const MOTION = {
  duration: { instant: 100, fast: 150, base: 200, moderate: 250, slow: 400, counter: 900 },
  ease: {
    standard: [0.2, 0, 0, 1],
    enter: [0, 0, 0.2, 1],
    exit: [0.4, 0, 1, 1],
    emphasized: [0.2, 0.9, 0.1, 1.05],
  },
  staggerStep: 40,                                       // мс между соседями
  pointerSpring: { stiffness: 260, damping: 26, mass: 0.6 }, // пружина наклона
  tiltMax: 6,                                             // градусов
}

// cubic-bezier(x1, y1, x2, y2) → функция t ∈ [0..1] → прогресс. Нужна для счётчика.
export function bezier([x1, y1, x2, y2]) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const x = t => ((ax * t + bx) * t + cx) * t
  const y = t => ((ay * t + by) * t + cy) * t
  const dx = t => (3 * ax * t + 2 * bx) * t + cx
  return p => {
    let t = p
    for (let i = 0; i < 6; i++) { // метод Ньютона: находим t, при котором x(t) = p
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= (x(t) - p) / d
    }
    return y(Math.min(1, Math.max(0, t)))
  }
}
