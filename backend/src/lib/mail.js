// Отправка писем. НАСТОЯЩЕЙ отправки пока нет (принятое решение для первого этапа):
// письмо записывается в таблицу mail_outbox, а сайт показывает его на экране «Почта (демо)».
// Когда подключим настоящую почту (SMTP, Resend, SendGrid…), поменяется только функция sendMail —
// все места, которые «шлют письма», останутся как есть.
import { query } from '../db.js'

// Подстановка переменных: «Привет, {name}!» → «Привет, Анна!»
export function renderTemplate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (match, name) => vars[name] ?? match)
}

// '2026-12-12', '18:00:00' → '12 дек · 18:00'
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
export function fmtWhen(date, time) {
  if (!date) return 'дата уточняется'
  const [, m, d] = date.split('-')
  return `${+d} ${MON[+m - 1]}${time ? ' · ' + time.slice(0, 5) : ''}`
}

// Ссылка на экран сайта. Код билета и почта — в адресе, чтобы гость без аккаунта открыл билет из письма.
export const ticketLink = r => `#/ticket/${r.code},${encodeURIComponent(r.email)}`
export const feedbackLink = r => `#/feedback/${r.code},${encodeURIComponent(r.email)}`

// «Отправить» письмо = положить в mail_outbox
export async function sendMail({ to, kind, subject, body, link = null, linkLabel = null }) {
  const { rows } = await query(
    `INSERT INTO mail_outbox (to_email, kind, subject, body, link, link_label)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [to, kind, subject, body, link, linkLabel],
  )
  return rows[0]
}

// Письмо по одному из трёх шаблонов, которые правит организатор (confirm, remind, after)
async function loadTemplate(key) {
  const { rows } = await query('SELECT subject, body FROM email_templates WHERE key = $1', [key])
  return rows[0]
}

// Письмо-билет: текст из шаблона confirm + код билета, время и адрес (QR рисует сайт по коду)
export async function sendTicketMail(registration, event, { again = false } = {}) {
  const tpl = await loadTemplate('confirm')
  const vars = { name: registration.first_name, event: event.title, date: fmtWhen(event.event_date, event.event_time), place: event.place }
  return sendMail({
    to: registration.email,
    kind: 'ticket',
    subject: (again ? 'Ещё раз: ' : '') + renderTemplate(tpl.subject, vars),
    body: `${renderTemplate(tpl.body, vars)}\n\nКод билета: ${registration.code}\nКогда: ${vars.date}\nГде: ${vars.place}`,
    link: ticketLink(registration),
    linkLabel: 'Открыть билет с QR',
  })
}

// Напоминание (шаблон remind) и письмо «после ивента» (шаблон after) — сразу многим
export async function sendTemplateToMany(key, registrations, event) {
  const tpl = await loadTemplate(key)
  for (const r of registrations) {
    const vars = { name: r.first_name, event: event.title, date: fmtWhen(event.event_date, event.event_time), place: event.place }
    await sendMail({
      to: r.email,
      kind: key,
      subject: renderTemplate(tpl.subject, vars),
      body: renderTemplate(tpl.body, vars),
      link: key === 'after' ? feedbackLink(r) : ticketLink(r),
      linkLabel: key === 'after' ? 'Оставить отзыв' : 'Открыть билет с QR',
    })
  }
  return registrations.length
}
