// =====================================================================
//  Общие кирпичики «живых» экранов (веб-версия, данные из API).
//
//  useApi(path)   — загрузить данные: { data, error, loading, reload }
//  useAction()    — выполнить действие (POST/PATCH/DELETE) и показать ответ сервера
//  ServerResponse — блок «Ответ сервера: 201 Created» + сообщение
//  LoadGate       — пока грузится — спиннер; ошибка 401/403 — «нужно войти»; другая ошибка — блок ошибки
// =====================================================================
import { useCallback, useEffect, useState } from 'react'
import { go } from '../nav'
import { api, ApiError, statusLine } from '../api'
import { useAuth } from '../auth'
import { LABELS } from '../mock'
import { Button, Empty, Note, Spinner, Toast } from '../ui'

// Ответ сервера: «201 Created» + сообщение. ok — успех (зелёный в дизайне), иначе — ошибка.
export function ServerResponse({ result }) {
  if (!result) return null
  const ok = result.status >= 200 && result.status < 300
  return (
    <div className={'server-response ' + (ok ? 'ok' : 'bad')} role="status">
      <div className="server-response__status mono">Ответ сервера: <b>{statusLine(result.status)}</b></div>
      {result.message && <div>{result.message}</div>}
      {result.body && <pre className="mono">{JSON.stringify(result.body, null, 2)}</pre>}
    </div>
  )
}

export const errorResult = err => ({ status: err.status, message: err.message })

// Загрузка данных. path = null — ничего не грузить (например, пока не выбран ивент).
// Перезагружается сама, когда меняется path или пользователь (вошёл / вышел).
export function useApi(path) {
  const auth = useAuth()
  const [state, setState] = useState({ data: null, error: null, loading: !!path })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick(t => t + 1), [])
  useEffect(() => {
    if (!path) { setState({ data: null, error: null, loading: false }); return }
    let alive = true
    setState(s => ({ ...s, loading: true, error: null }))
    api('GET', path)
      .then(r => alive && setState({ data: r.data, error: null, loading: false }))
      .catch(err => alive && setState({ data: null, error: err, loading: false }))
    return () => { alive = false }
  }, [path, tick, auth?.user?.id])
  return { ...state, reload }
}

// Действие с ответом сервера. run() возвращает ответ или null (если была ошибка — она уже показана).
//   const { run, result, busy, fields } = useAction()
//   await run('POST', '/events/5/publish', {}, res => res.data.message)
export function useAction() {
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(null)
  const [fields, setFields] = useState({})
  const run = useCallback(async (method, path, body, message, key = path) => {
    setBusy(key); setResult(null); setFields({})
    try {
      const res = await api(method, path, body)
      const text = typeof message === 'function' ? message(res) : message ?? res.data?.message
      setResult({ status: res.status, message: text })
      return res
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
      setFields(err.fields)
      setResult(errorResult(err))
      return null
    } finally { setBusy(null) }
  }, [])
  const clear = useCallback(() => { setResult(null); setFields({}) }, [])
  return { run, result, busy, fields, clear, setResult }
}

// Кому доступен раздел — подсказка с тестовым входом
const WHO = {
  admin: ['Админ', 'admin@picsart.academy'],
  staff: ['Организатор или админ', 'staff@picsart.academy'],
  creator: ['Преподаватель, организатор или админ', 'teacher@picsart.academy'],
  user: ['Любой вошедший пользователь', 'anna@student.am'],
}

export function NeedLogin({ title, who = 'user', error }) {
  const [label, mail] = WHO[who]
  return (
    <>
      {title && <h1 className="page">{title}</h1>}
      {error && <ServerResponse result={errorResult(error)} />}
      <Note>Раздел доступен: <b>{label}</b>. Тестовый вход: <b>{mail}</b> / 123456.</Note>
      <Button onClick={() => go('login')}>Войти</Button>
    </>
  )
}

// Обёртка для экранов, которые что-то загружают
export function LoadGate({ title, who, state, children }) {
  if (state.error) {
    if (state.error.status === 401 || state.error.status === 403) return <NeedLogin title={title} who={who} error={state.error} />
    return (
      <>
        {title && <h1 className="page">{title}</h1>}
        <ServerResponse result={errorResult(state.error)} />
        <Button variant="ghost" onClick={state.reload}>Попробовать снова</Button>
      </>
    )
  }
  if (!state.data) return <>{title && <h1 className="page">{title}</h1>}<Spinner /></>
  return children(state.data)
}

// Экран требует вход определённой ролью (проверка ДО запроса — чтобы не мигала ошибка).
// Настоящая защита — на сервере; это только подсказка.
const ROLE_GROUPS = { admin: ['admin'], staff: ['staff', 'admin'], creator: ['teacher', 'staff', 'admin'], user: ['guest', 'student', 'teacher', 'staff', 'admin'] }
export function useRoleGate(who) {
  const auth = useAuth()
  if (!auth.ready) return 'wait'
  if (!auth.user) return 'login'
  return ROLE_GROUPS[who].includes(auth.user.role) ? 'ok' : 'forbidden'
}
export function RoleGate({ who, title, children }) {
  const gate = useRoleGate(who)
  const auth = useAuth()
  if (gate === 'wait') return <Spinner />
  if (gate === 'login') return <NeedLogin title={title} who={who} />
  if (gate === 'forbidden') {
    return (
      <>
        {title && <h1 className="page">{title}</h1>}
        <Empty icon="⊘" title="Нет доступа">{`Вы вошли как ${LABELS.role[auth.user.role]}. Раздел доступен: ${WHO[who][0]}.`}</Empty>
        <Button variant="ghost" onClick={() => go('home')}>На главную</Button>
      </>
    )
  }
  return children
}

// Всплывашка после успешного действия
export const DoneToast = ({ result }) => (result && result.status < 300 ? <Toast>{statusLine(result.status)}</Toast> : null)

// Параметр из адреса: #/ticket/EH-AB12CD34,anna%40student.am → { code, email }
export function ticketParam(param) {
  if (!param) return { code: '', email: '' }
  const [code, email = ''] = param.split(',')
  return { code: decodeURIComponent(code), email: decodeURIComponent(email) }
}

// '2026-12-12' + '18:00:00' для полей формы
export const timeValue = t => (t ? t.slice(0, 5) : '')
