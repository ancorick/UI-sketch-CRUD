// =====================================================================
//  Переводчик интерфейса RU → EN.
//  В коде тексты написаны по-русски (это «исходник»), английский берётся из словаря (en/*.js).
//  Переводчик обходит страницу и заменяет:
//    - текстовые узлы,
//    - атрибуты placeholder, aria-label, title, alt,
//  и следит за изменениями (MutationObserver), поэтому работает и для экранов, которые React
//  перерисовывает позже, и для ответов сервера, которые появляются после запроса.
//  Русский режим — это просто возврат исходных текстов (мы помним оригинал каждого узла).
//
//  Порядок поиска перевода для строки:
//    1) точное совпадение в словаре EN;
//    2) шаблон из PATTERNS (для фраз с числами, именами: «Записались: 86 / 120»);
//    3) не нашли — оставляем как есть (такие строки ловит проверка полноты, см. ГАЙД.md).
// =====================================================================
import { EN, PATTERNS, NAMES, INITIALS } from './en'

const CYR = /[А-Яа-яЁё]/
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt']
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE'])

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NOT_CYR = '(?<![А-Яа-яЁё])'
const NOT_CYR_AFTER = '(?![А-Яа-яЁё])'
const NAME_RE = new RegExp(NOT_CYR + '(' + Object.keys(NAMES).sort((a, b) => b.length - a.length).map(esc).join('|') + ')' + NOT_CYR_AFTER, 'g')
const KEYS = Object.keys(EN)

// Перевод одной строки без внешних пробелов. null — перевода нет.
function lookup(core) {
  const hit = EN[core]
  if (hit !== undefined) return hit
  if (INITIALS[core]) return INITIALS[core]

  // Несколько строк в одном текстовом узле (письма в предпросмотре): переводим каждую строку отдельно
  if (core.includes('\n')) {
    const lines = core.split('\n')
    const out = lines.map(l => { const m = l.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[1] + t(m[2]) + m[3] })
    return out.join('\n')
  }

  // Обрезанные в интерфейсе тексты («Три года назад я не знала, что такое UX. Сейчас…»): ищем полную фразу по началу
  if (core.endsWith('…')) {
    const prefix = core.slice(0, -1)
    const key = KEYS.find(k => k.startsWith(prefix) && k.length > prefix.length)
    if (key) return EN[key].slice(0, prefix.length) + '…'
  }
  for (const [re, fn] of PATTERNS) {
    const m = core.match(re)
    if (m) {
      const out = fn(...m.slice(1).map(part => (CYR.test(part) ? t(part) : part)))
      if (out != null) return out
    }
  }
  // Последний шанс: заменить известные имена («Анна Саакян (anna@student.am)»)
  const named = core.replace(NAME_RE, m => NAMES[m])
  if (named !== core && !CYR.test(named)) return named
  return null
}

// t('Русская строка') → английская (или та же строка, если перевода нет). Для кода: заголовок вкладки и т.п.
export function t(raw) {
  if (typeof raw !== 'string' || !CYR.test(raw)) return raw
  const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/)
  const out = lookup(m[2])
  return out == null ? raw : m[1] + out + m[3]
}

// Все русские строки без перевода, которые сейчас на странице (для проверки полноты)
export function findUntranslated(root = document.body) {
  const missing = new Set()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement && !SKIP.has(n.parentElement.tagName) && CYR.test(n.data)) missing.add(n.data.trim())
  }
  root.querySelectorAll('*').forEach(el => ATTRS.forEach(a => { const v = el.getAttribute(a); if (v && CYR.test(v)) missing.add(v.trim()) }))
  return [...missing]
}

let observer = null

// Память об оригиналах живёт между запусками переводчика: иначе при смене EN → RU мы бы не знали, что возвращать.
const textState = new WeakMap()   // узел → { orig, shown }
const attrState = new WeakMap()   // элемент → { атрибут: { orig, shown } }

export function startTranslator(lang, root = document.body) {
  stopTranslator()

  const doText = node => {
    if (node.parentElement && SKIP.has(node.parentElement.tagName)) return
    const st = textState.get(node)
    if (st && node.data === st.shown) {                 // уже обработан нами
      if (lang === 'ru' && st.orig !== st.shown) { node.data = st.orig; textState.delete(node) }
      return
    }
    const orig = node.data                              // новый или перерисованный React'ом текст
    if (lang === 'ru') return
    const shown = t(orig)
    if (shown !== orig) { node.data = shown; textState.set(node, { orig, shown }) }
  }

  const doAttrs = el => {
    if (!el.getAttribute) return
    for (const a of ATTRS) {
      const v = el.getAttribute(a)
      if (v == null) continue
      const bag = attrState.get(el) || {}
      const st = bag[a]
      if (st && v === st.shown) {
        if (lang === 'ru' && st.orig !== st.shown) { el.setAttribute(a, st.orig); delete bag[a] }
        continue
      }
      if (lang === 'ru' || !CYR.test(v)) continue
      const shown = t(v)
      if (shown !== v) { el.setAttribute(a, shown); bag[a] = { orig: v, shown }; attrState.set(el, bag) }
    }
  }

  const walk = start => {
    if (start.nodeType === Node.TEXT_NODE) return doText(start)
    if (start.nodeType !== Node.ELEMENT_NODE) return
    doAttrs(start)
    const w = document.createTreeWalker(start, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    for (let n = w.nextNode(); n; n = w.nextNode()) (n.nodeType === Node.TEXT_NODE ? doText(n) : doAttrs(n))
  }

  document.documentElement.lang = lang
  walk(root)   // в русском режиме обход возвращает оригиналы всех узлов, которые мы раньше перевели

  observer = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk)
      else if (m.type === 'characterData') doText(m.target)
      else if (m.type === 'attributes') doAttrs(m.target)
    }
  })
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

export function stopTranslator() {
  observer?.disconnect()
  observer = null
}
