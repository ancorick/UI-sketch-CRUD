// =====================================================================
//  Все запросы фронта к бэкенду проходят через функцию api().
//  - адрес: /api/... (Vite-прокси пересылает на http://localhost:4000, см. vite.config.js)
//  - токен входа: кладём в заголовок Authorization: Bearer <токен>
//  - каждый ответ записываем в журнал «Сеть» (метод, путь, код статуса, время) — его видно в панели веб-версии
//  - ошибка сервера превращается в ApiError с кодом и полями формы ({ email: 'Эта почта уже…' })
// =====================================================================
const BASE = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'eh-token'

// Расшифровка кодов статуса HTTP — чтобы видеть не просто «201», а «201 Created»
export const STATUS_TEXT = {
  0: 'Нет связи', 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized',
  403: 'Forbidden', 404: 'Not Found', 409: 'Conflict', 500: 'Internal Server Error', 502: 'Bad Gateway', 504: 'Gateway Timeout',
}
export const statusLine = status => `${status} ${STATUS_TEXT[status] || ''}`.trim()

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || `Ошибка ${statusLine(status)}`)
    this.status = status
    this.fields = data?.fields || {}   // ошибки по полям формы — сервер отдаёт их при 400
  }
}

// ---------- Токен входа ----------
// localStorage есть только в браузере — оборачиваем, чтобы модуль не падал вне его (тесты, серверный рендер)
const storage = (() => { try { return globalThis.localStorage ?? null } catch { return null } })()
let token = storage?.getItem(TOKEN_KEY) ?? null
export const getToken = () => token
export function setToken(value) {
  token = value || null
  if (token) storage?.setItem(TOKEN_KEY, token)
  else storage?.removeItem(TOKEN_KEY)
}

// ---------- Журнал «Сеть» ----------
const MAX_LOG = 8
let netLog = []
let seq = 0 // номер запроса — уникальный ключ строки журнала
const listeners = new Set()
export const getNetLog = () => netLog
export function onNetLog(fn) { listeners.add(fn); return () => listeners.delete(fn) }
function record(entry) {
  netLog = [{ ...entry, id: ++seq }, ...netLog].slice(0, MAX_LOG)
  listeners.forEach(fn => fn(netLog))
}

// ---------- Сам запрос ----------
export async function api(method, path, body) {
  const started = performance.now()
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    record({ method, path, status: 0, ms: Math.round(performance.now() - started), at: Date.now() })
    throw new ApiError(0, { error: 'Нет связи с API. Запущен ли бэкенд? (папка backend → npm run dev)' })
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null)
  record({ method, path, status: res.status, ms: Math.round(performance.now() - started), at: Date.now() })

  if (!res.ok) {
    // 5xx без тела — обычно это прокси Vite: бэкенд не запущен
    if (res.status >= 500 && !data) throw new ApiError(res.status, { error: 'API не отвечает. Запущен ли бэкенд? (папка backend → npm run dev)' })
    throw new ApiError(res.status, data)
  }
  return { status: res.status, data }
}
