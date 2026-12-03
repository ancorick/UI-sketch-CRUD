// Настоящий вход через API. Работает только в веб-версии (в карте скетча — тестовые данные).
//   register() → POST /api/auth/register  (201 Created; токен приходит, только если аккаунт сразу активен)
//   login()    → POST /api/auth/login     (200 OK + токен)
//   при открытии страницы, если токен сохранён → GET /api/me — узнаём, кто вошёл
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from './api'

// В карте скетча контекста нет (null) — экраны показывают тестовые данные.
// В веб-версии здесь { live: true, user, login, register, logout, ... } — экраны работают с API.
export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Куда вести человека после входа — «домашний» экран его роли
export const ROLE_HOME = { guest: 'home', user: 'home', student: 'home', teacher: 't-events', staff: 's-events', admin: 'a-overview' }

export function useAuthState(enabled) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [apiUp, setApiUp] = useState(null) // null — ещё не знаем, true/false — отвечает ли API

  useEffect(() => {
    if (!enabled) return
    api('GET', '/health').then(() => setApiUp(true)).catch(() => setApiUp(false))
    if (!getToken()) { setReady(true); return }
    api('GET', '/me')
      .then(r => setUser(r.data))
      .catch(() => setToken(null)) // токен устарел или аккаунт заблокирован — выходим
      .finally(() => setReady(true))
  }, [enabled])

  const login = useCallback(async (email, password) => {
    const res = await api('POST', '/auth/login', { email, password })
    setToken(res.data.token)
    setUser(res.data.user)
    return res
  }, [])

  const register = useCallback(async body => {
    const res = await api('POST', '/auth/register', body)
    if (res.data.token) { setToken(res.data.token); setUser(res.data.user) } // сразу активен — сразу вошёл
    return res
  }, [])

  const logout = useCallback(() => { setToken(null); setUser(null) }, [])
  // Перечитать себя после правки профиля или подтверждения почты
  const refresh = useCallback(() => api('GET', '/me').then(r => setUser(r.data)), [])

  return { live: true, user, ready, apiUp, login, register, logout, refresh }
}
