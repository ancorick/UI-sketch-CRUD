// Два режима одного приложения:
//   1) «Карта скетча» (mode=sketch) — слева все экраны, справа «устройство», кнопки состояний, API-подсказки.
//   2) «Веб-версия»   (mode=web)    — тот же продукт как настоящий сайт: на всё окно, переходы по кнопкам,
//                                      а в углу маленькая панель: Дизайн ↔ Скетч, тема, «Смотреть как» (роль).
// Адрес экрана — в хеше: #/event/full → экран «event», состояние «full». Работает в обоих режимах.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GROUPS, SCREENS } from './screens/registry'
import { viewer as VIEWERS, LABELS } from './mock'
import { AppHeader, BottomNav } from './ui'
import { DesignContext } from './design/DesignContext'
import { setupMotion } from './design/motion'
import { go } from './nav'
import { AuthContext, useAuthState } from './auth'
import { getNetLog, onNetLog, statusLine } from './api'
import { startTranslator, stopTranslator, t } from './i18n/translator'

const parseHash = () => {
  const [id, variant] = window.location.hash.replace(/^#\/?/, '').split('/')
  return { id: id || 'home', variant }
}

// Значение из адреса (?design=v2) → из памяти браузера → по умолчанию
const params = new URLSearchParams(window.location.search)
const initial = (key, storageKey, fallback) => params.get(key) || localStorage.getItem(storageKey) || fallback

// Подписка на системную настройку (тёмная тема, «уменьшить движение»)
function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatches(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return matches
}

// Роли для демо-входа в веб-версии и «домашний» экран каждой роли
const ROLES_DEMO = [['guest', 'Гость (без аккаунта)'], ['user', 'Пользователь'], ['student', 'Студент'], ['teacher', 'Преподаватель'], ['staff', 'Организатор'], ['admin', 'Админ']]
const ROLE_HOME = { guest: 'home', user: 'home', student: 'home', teacher: 't-events', staff: 's-events', admin: 'a-overview' }

// Какое состояние экрана показать в веб-версии, если в адресе его нет:
// то, что совпадает с ролью (главная «Студент», профиль «Преподаватель», билеты «Гость»…), иначе первое.
function pickVariant(screen, role, asked) {
  const keys = (screen.variants || []).map(v => v[0])
  if (asked && keys.includes(asked)) return asked
  if (keys.includes(role)) return role
  if (role === 'guest' && keys.includes('logged-out')) return 'logged-out'
  if (role === 'admin' && keys.includes('staff')) return 'staff'
  return keys[0]
}

// «Устройство» с продуктом: шапка, экран, меню. Общее для обоих режимов.
// web — веб-версия: если у экрана есть живая версия (screen.live, данные из API) — показываем её,
// а второй кусок адреса (#/event/12) передаём как param. В карте скетча — макет с тестовыми данными.
function Product({ deviceRef, screen, variant, param, web, user, deviceClass, designOn, theme, reduced }) {
  const Screen = web && screen.live ? screen.live : screen.component
  return (
    // data-design="v2" включает слой design-v2.css. Без атрибута — чистый серый скетч.
    <div ref={deviceRef} className={'device ' + deviceClass}
      data-design={designOn ? 'v2' : undefined}
      data-theme={designOn ? theme : undefined}
      data-motion={designOn && reduced ? 'reduce' : undefined}>
      <div className="app" data-area={screen.area}>
        {screen.area !== 'none' && <AppHeader area={screen.area} user={user} />}
        <div className="screen">
          {/* key — чтобы при смене экрана срабатывала анимация «смены страницы» */}
          <div key={screen.id + (web ? '' : variant)} className={'wrap w-' + (screen.width || 'mid')}>
            <Screen variant={variant} param={param} />
          </div>
        </div>
        {screen.area !== 'none' && screen.nav && <BottomNav area={screen.area} current={screen.nav} />}
      </div>
    </div>
  )
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  const [mode, setMode] = useState(() => initial('mode', 'sketch-mode', 'sketch'))   // sketch | web
  const [device, setDevice] = useState(() => initial('device', 'sketch-device', 'mobile'))
  const [design, setDesign] = useState(() => initial('design', 'sketch-design', 'off'))
  const [theme, setTheme] = useState(() => initial('theme', 'sketch-theme', 'dark'))
  const [motion, setMotion] = useState(() => initial('motion', 'sketch-motion', 'system'))
  const [role, setRole] = useState(() => initial('role', 'web-role', 'guest'))         // «Смотреть как» в веб-версии
  const [dockOpen, setDockOpen] = useState(true)
  // Язык интерфейса. Основной ВСЕГДА английский: каждое новое открытие начинается с EN.
  // Выбор помним только в текущей вкладке (sessionStorage); ?lang=ru открывает сразу русский.
  const [lang, setLang] = useState(() => (params.get('lang') || sessionStorage.getItem('eh-lang') || 'en') === 'ru' ? 'ru' : 'en')
  const [filter, setFilter] = useState('')
  const deviceRef = useRef(null)

  const web = mode === 'web'
  const designOn = design === 'v2'
  const systemLight = useMedia('(prefers-color-scheme: light)')
  const systemReduce = useMedia('(prefers-reduced-motion: reduce)')
  const resolvedTheme = theme === 'system' ? (systemLight ? 'light' : 'dark') : theme
  const reduced = motion === 'reduce' || (motion === 'system' && systemReduce)
  const toggleDesign = () => setDesign(d => (d === 'v2' ? 'off' : 'v2'))

  // Настоящий вход через API — только в веб-версии
  const auth = useAuthState(web)
  const [net, setNet] = useState(getNetLog)
  useEffect(() => onNetLog(setNet), [])
  // Если вошли по-настоящему — роль из базы; иначе — демо-роль «Смотреть как»
  const effectiveRole = web && auth.user ? auth.user.role : role

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => localStorage.setItem('sketch-mode', mode), [mode])
  useEffect(() => localStorage.setItem('sketch-device', device), [device])
  useEffect(() => localStorage.setItem('sketch-design', design), [design])
  useEffect(() => localStorage.setItem('sketch-theme', theme), [theme])
  useEffect(() => localStorage.setItem('sketch-motion', motion), [motion])
  useEffect(() => localStorage.setItem('web-role', role), [role])
  useEffect(() => sessionStorage.setItem('eh-lang', lang), [lang])

  // Переводчик следит за страницей и подменяет тексты. useLayoutEffect — чтобы русский не мелькнул до первой отрисовки.
  useLayoutEffect(() => { startTranslator(lang); return stopTranslator }, [lang])

  // Клавиша D — быстро включить/выключить дизайн (кроме случаев, когда печатаешь в поле)
  useEffect(() => {
    const onKey = e => {
      if (e.key.toLowerCase() !== 'd' && e.key.toLowerCase() !== 'в') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest('input, textarea, select, [contenteditable]')) return
      toggleDesign()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const screen = SCREENS.find(s => s.id === route.id) || SCREENS.find(s => s.id === '404')
  const variants = screen.variants || []
  // В карте — выбранное кнопкой состояние; в веб-версии — подходящее под роль
  const variant = web
    ? pickVariant(screen, effectiveRole, route.variant)
    : (route.variant && variants.some(([v]) => v === route.variant) ? route.variant : variants[0]?.[0])
  // Кто смотрит: в веб-версии — вошедший пользователь (из API) или демо-роль; в карте — тот, кто задан для экрана
  const viewerKey = web ? effectiveRole : (screen.viewerByVariant?.[variant] ?? screen.viewer)
  const user = web && auth.user ? auth.user : (VIEWERS[viewerKey] ?? null)
  const q = filter.trim().toLowerCase()
  const visible = SCREENS.filter(s => !q || (s.title + ' ' + s.id + ' ' + (s.api || []).join(' ')).toLowerCase().includes(q))

  useEffect(() => {
    document.title = `${t(screen.title)} — ${web ? 'Event Hub' : 'Event Hub Sketch'}`
    deviceRef.current?.querySelector('.screen')?.scrollTo(0, 0)
  }, [screen, variant, web, lang])

  // Слой движения (появление, каскад, подсветка, наклон) — только при включённом дизайне.
  // useLayoutEffect: атрибуты появления ставятся ДО первой отрисовки, поэтому блоки не мигают.
  useLayoutEffect(() => {
    if (!designOn || !deviceRef.current) return
    return setupMotion(deviceRef.current, { reduced })
  }, [designOn, reduced, screen, variant, device, web])

  const designValue = useMemo(() => ({ on: designOn, reduced, theme: resolvedTheme }), [designOn, reduced, resolvedTheme])

  // Переключение режимов. В веб-версию — с главной экрана текущей роли, если сейчас открыт служебный экран.
  const openWeb = () => {
    setMode('web')
    if (['gallery', '404', '403', '401', '500', 'offline', 'loading'].includes(screen.id)) go(ROLE_HOME[role])
  }
  const loginAs = r => { setRole(r); go(ROLE_HOME[r]) }

  const designToggle = (
    <button type="button" role="switch" aria-checked={designOn} className="design-toggle" onClick={toggleDesign}
      title="Включить или выключить дизайн v2 (клавиша D)">
      <span className="track" aria-hidden><span className="dot" /></span>
      {designOn ? 'Дизайн' : 'Скетч'}
    </button>
  )
  // Переключатель языка EN | RU. Английский — основной.
  const langSwitch = (
    <div className="devsw" role="group" aria-label="Language">
      <button aria-pressed={lang === 'en'} onClick={() => setLang('en')} title="English">EN</button>
      <button aria-pressed={lang === 'ru'} onClick={() => setLang('ru')} title="Русский">RU</button>
    </div>
  )
  const themeButtons = designOn && (
    <div className="devsw" role="group" aria-label="Тема">
      {[['dark', '☾ Тёмная'], ['light', '☀ Светлая'], ['system', '◐ Как в системе']].map(([v, l]) => (
        <button key={v} aria-pressed={theme === v} onClick={() => setTheme(v)}>{l}</button>
      ))}
    </div>
  )

  // =================== ВЕБ-ВЕРСИЯ ===================
  if (web) {
    return (
      <AuthContext.Provider value={auth}>
      <DesignContext.Provider value={designValue}>
        <Product deviceRef={deviceRef} screen={screen} variant={variant} param={route.variant} web user={user} deviceClass="web"
          designOn={designOn} theme={resolvedTheme} reduced={reduced} />

        {/* Панель инструментов поверх сайта. Это не часть продукта — поэтому всегда в стиле скетча. */}
        <aside className={'web-dock' + (dockOpen ? '' : ' closed')} aria-label="Панель веб-версии">
          <button type="button" className="web-dock__toggle" onClick={() => setDockOpen(o => !o)} aria-expanded={dockOpen}
            title={dockOpen ? 'Свернуть панель' : 'Открыть панель'}>{dockOpen ? '×' : '⚙'}</button>
          {dockOpen && (
            <div className="web-dock__body">
              <div className="web-dock__title">ВЕБ-ВЕРСИЯ</div>
              {langSwitch}
              {designToggle}
              {themeButtons}
              <div className={'web-dock__api ' + (auth.apiUp ? 'up' : auth.apiUp === false ? 'down' : '')}>
                {auth.apiUp ? '● API подключено' : auth.apiUp === false ? '✕ API не отвечает — запустите backend' : '… проверяю API'}
              </div>
              {auth.user ? (
                <div className="web-dock__field">
                  Вы вошли (настоящий вход)
                  <span className="web-dock__me">{auth.user.email} · {LABELS.role[auth.user.role]}</span>
                  <button type="button" className="web-dock__link" onClick={() => { auth.logout(); go('home') }}>Выйти</button>
                </div>
              ) : (
                <label className="web-dock__field">
                  Смотреть как (демо, без входа)
                  <select value={role} onChange={e => loginAs(e.target.value)}>
                    {ROLES_DEMO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <span className="web-dock__links">
                    <button type="button" className="web-dock__link" onClick={() => go('login')}>Войти</button>
                    <button type="button" className="web-dock__link" onClick={() => go('signup')}>Регистрация</button>
                  </span>
                </label>
              )}
              {/* Журнал запросов: метод, путь, код статуса — видно, что ответил сервер */}
              {net.length > 0 && (
                <div className="web-dock__net">
                  <div className="web-dock__title">СЕТЬ</div>
                  {net.slice(0, 5).map(n => (
                    <div key={n.id} className={'net-row ' + (n.status >= 200 && n.status < 300 ? 'ok' : 'bad')}>
                      <span className="mono">{n.method} {n.path}</span>
                      <b className="mono">{statusLine(n.status)}</b>
                    </div>
                  ))}
                </div>
              )}
              <button type="button" className="web-dock__link" onClick={() => go('mail', auth.user ? encodeURIComponent(auth.user.email) : undefined)}>✉ Почта (демо)</button>
              <button type="button" className="web-dock__back" onClick={() => setMode('sketch')}>← Карта скетча</button>
            </div>
          )}
        </aside>
      </DesignContext.Provider>
      </AuthContext.Provider>
    )
  }

  // =================== КАРТА СКЕТЧА ===================
  return (
    <div className="shell">
      {/* ---------- Карта экранов ---------- */}
      <aside className="index" aria-label="Карта экранов">
        <h1>EVENT HUB · UI SKETCH</h1>
        <p className="sub">{SCREENS.length} экранов · серый скетч · mobile-first</p>
        <button type="button" className="to-web" onClick={openWeb}>🌐 Открыть веб-версию →</button>
        {/* Поиск по карте — в СВОЕЙ форме. Иначе менеджер паролей Chrome считает его полем логина для любого поля
            пароля на экране (вход, удаление аккаунта…) и вписывает сюда сохранённую почту. autocomplete="off" он игнорирует. */}
        <form role="search" className="index-search" autoComplete="off" onSubmit={e => e.preventDefault()}>
          <input type="search" name="screen-filter" id="screen-filter" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other"
            placeholder="Найти экран или /api/…" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Найти экран" />
        </form>
        {GROUPS.map(g => {
          const items = visible.filter(s => s.group === g)
          if (!items.length) return null
          return (
            <div key={g}>
              <div className="grp">{g}</div>
              {items.map(s => (
                <a key={s.id} href={'#/' + s.id} aria-current={s.id === screen.id ? 'page' : undefined}>
                  <span>{s.title}</span>
                  {s.variants && <small>{s.variants.length}</small>}
                </a>
              ))}
            </div>
          )
        })}
        <div className="legend">
          Цифра справа — сколько состояний у экрана.<br />
          Буквы у API: <b>C</b> создать · <b>R</b> прочитать · <b>U</b> изменить · <b>D</b> удалить.<br />
          Клавиша <b>D</b> — включить или выключить дизайн.
        </div>
      </aside>

      {/* ---------- Сцена ---------- */}
      <main className="stage">
        <div className="stage-bar">
          <div>
            <h2>{screen.title}</h2>
            <div className="who">
              {screen.group} · смотрит: <b>{user ? `${LABELS.role[user.role]} (${user.email})` : 'гость без аккаунта'}</b> · <span className="mono">#/{screen.id}{variant ? '/' + variant : ''}</span>
            </div>
            {screen.api && (
              <div className="api">
                {screen.api.map(([op, path]) => <code key={path}><b>{op}</b>{path}</code>)}
              </div>
            )}
          </div>
          <div className="stage-tools">
            <div className="devsw" role="group" aria-label="Режим">
              <button aria-pressed="true">▦ Карта скетча</button>
              <button aria-pressed="false" onClick={openWeb}>🌐 Веб-версия</button>
            </div>
            {langSwitch}
            {designToggle}
            {themeButtons}
            {designOn && (
              <div className="devsw" role="group" aria-label="Движение">
                {[['system', 'Движение: как в системе'], ['full', 'Полное'], ['reduce', 'Меньше']].map(([v, l]) => (
                  <button key={v} aria-pressed={motion === v} onClick={() => setMotion(v)}>{l}</button>
                ))}
              </div>
            )}
            <div className="devsw" role="group" aria-label="Устройство">
              <button aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>Телефон 390</button>
              <button aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>Десктоп</button>
            </div>
          </div>
        </div>

        {variants.length > 0 && (
          <div className="variants" role="group" aria-label="Состояние экрана">
            <span>СОСТОЯНИЕ:</span>
            {variants.map(([v, label]) => (
              <button key={v} aria-pressed={v === variant} onClick={() => { window.location.hash = `/${screen.id}/${v}` }}>{label}</button>
            ))}
          </div>
        )}
        {screen.notes && <div className="notes"><b>Правило:</b> {screen.notes}</div>}

        <DesignContext.Provider value={designValue}>
          <Product deviceRef={deviceRef} screen={screen} variant={variant} user={user}
            deviceClass={device + (screen.area === 'none' ? ' free' : '')}
            designOn={designOn} theme={resolvedTheme} reduced={reduced} />
        </DesignContext.Provider>
      </main>
    </div>
  )
}
