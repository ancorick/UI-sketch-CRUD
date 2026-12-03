// Шаблоны для фраз, в которых есть числа, даты, имена. Каждый шаблон: [регулярка, функция(части) → английская строка].
// Части, в которых есть кириллица, переводятся рекурсивно (через словарь) ещё ДО вызова функции.

// Месяцы: и короткие из mock.js («дек»), и из toLocaleString('ru-RU') («дек.», «сент.»). Длинные — раньше коротких.
const MON = { янв: 'Jan', февр: 'Feb', фев: 'Feb', мар: 'Mar', апр: 'Apr', мая: 'May', июн: 'Jun', июл: 'Jul', авг: 'Aug', сент: 'Sep', сен: 'Sep', окт: 'Oct', нояб: 'Nov', ноя: 'Nov', дек: 'Dec' }
const MON_RE = Object.keys(MON).join('|')

// Имена людей из тестовых данных. Работают и внутри длинных строк: «Анна Саакян (anna@student.am)».
// Имена, которые люди вводят сами, остаются как введены.
export const NAMES = {
  'Анна Саакян': 'Anna Saakyan', 'Давид Оганесян': 'David Oganesyan', 'Организатор Академии': 'Academy Organizer',
  'Администратор Event Hub': 'Event Hub Administrator', 'Лилит Асатрян': 'Lilit Asatryan', 'Карен Петросян': 'Karen Petrosyan',
  'Спам Бот': 'Spam Bot', 'Анаит Мартиросян': 'Anait Martirosyan', 'Арам Саргсян': 'Aram Sargsyan', 'Мариам Карапетян': 'Mariam Karapetyan',
  'Нарек Мкртчян': 'Narek Mkrtchyan', 'Тигран Пашинян': 'Tigran Pashinyan', 'Элен Григорян': 'Elen Grigoryan',
  'Анна': 'Anna', 'Давид': 'David', 'Нарек': 'Narek', 'Тигран': 'Tigran', 'Мариам': 'Mariam', 'Элен': 'Elen', 'Анаит': 'Anait',
  'Лилит': 'Lilit', 'Карен': 'Karen', 'Арам': 'Aram',
  'Саакян': 'Saakyan', 'Оганесян': 'Oganesyan', 'Мкртчян': 'Mkrtchyan', 'Пашинян': 'Pashinyan', 'Григорян': 'Grigoryan',
  'Карапетян': 'Karapetyan', 'Асатрян': 'Asatryan', 'Петросян': 'Petrosyan', 'Саргсян': 'Sargsyan', 'Мартиросян': 'Martirosyan',
  'Фиктивный Тест': 'Fictional Test', 'Удали Меня': 'Delete Me',
}

// Инициалы на аватарках: «АС» → «AS»
export const INITIALS = { АС: 'AS', ОА: 'OA', ЛА: 'LA', СБ: 'SB', КП: 'KP', ДО: 'DO', АМ: 'AM', АE: 'AE', МК: 'MK', НМ: 'NM', ТП: 'TP', ЭГ: 'EG', АМ: 'AM', ФТ: 'FT', УМ: 'DM' }

export const PATTERNS = [
  // ---------- даты и время ----------
  [new RegExp(`^(\\d{1,2}) (${MON_RE})(\\.?)(,?)(.*)$`), (d, m, dot, comma, rest) => `${d} ${MON[m]}${comma}${rest}`],
  [/^· (\d+) ч назад$/, h => `· ${h} h ago`],
  [/^(\d+) мс$/, n => `${n} ms`],
  [/^(\d+) дней$/, n => `${n} days`],

  // ---------- счётчики и подписи с числами ----------
  [/^Оценка (\d) из (\d)$/, (a, b) => `Rating ${a} of ${b}`],
  [/^Шаг (\d) из (\d)$/, (a, b) => `Step ${a} of ${b}`],
  [/^([\d.]+)% от предыдущего шага$/, p => `${p}% of the previous step`],
  [/^([^\d(:]+?)(: | \()(\d+)(\)?)$/, (label, sep, n, close) => `${label}${sep}${n}${close}`],   // «Черновики (1)», «Найдено: 3»

  // ---------- билеты и письма ----------
  [/^QR-код билета (.+)$/, c => `Ticket QR code ${c}`],
  [/^Твой билет — (.+)$/, e => `Your ticket — ${e}`],
  [/^Завтра: (.+)$/, e => `Tomorrow: ${e}`],
  [/^✓ (.+): пускаем$/, n => `✓ ${n}: let in`],
  [/^Билет уже использован \((.+)\)$/, n => `Ticket already used (${n})`],
  [/^Билет отправлен на (.+) ещё раз$/, m => `Ticket sent to ${m} again`],
  [/^Билет на другой ивент: «(.+)»$/, e => `Ticket for a different event: “${e}”`],
  [/^Привет, (.+)! Ниже твой QR, время и адрес\. Покажи QR на входе\.$/, n => `Hi, ${n}! Below are your QR, time and address. Show the QR at the door.`],
  [/^Напоминаем: (.+?), (.+)\. Возьми телефон с QR из письма\.$/, (d, p) => `Reminder: ${d}, ${p}. Bring your phone with the QR from the email.`],
  [/^Открыли регистрацию на «(.+)»\. (\d+) мест, вход свободный\.$/, (e, n) => `Registration is open for “${e}”. ${n} seats, free entry.`],
  [/^Описание ивента «(.+)»\. Что будет, кому полезно, что взять с собой\.$/, e => `Description of the event “${e}”. What to expect, who it's for, what to bring.`],
  [/^Описание ивента «(.+)»\. Что будет, кому полезно, что взять с собой$/, e => `Description of the event “${e}”. What to expect, who it's for, what to bring`],
  [/^(\S+@\S+)\. Его билеты останутся\. Это нельзя отменить\.$/, m => `${m}. Their tickets will remain. This cannot be undone.`],
  [/^Описание ивента «(.+)»$/, e => `Description of the event “${e}”`],
  [/^Описание ивента «(.+)»\. Что будет, кому полезно, что взять с собой\.\s*(.*)$/, e => `Description of the event “${e}”. What to expect, who it's for, what to bring.`],

  // ---------- сообщения сервера с подстановками ----------
  [/^Минимум (\d+) символов$/, n => `At least ${n} characters`],
  [/^Максимум (\d+) символов$/, n => `At most ${n} characters`],
  [/^Не больше (\d+)$/, n => `At most ${n}`],
  [/^Не меньше (\d+)$/, n => `At least ${n}`],
  [/^Допустимо: (.+)$/, v => `Allowed: ${v}`],
  [/^QR-код отправлен на (.+)$/, m => `QR code sent to ${m}`],
  [/^Эта почта уже записана\. Билет отправлен на (.+) ещё раз$/, m => `This email is already registered. The ticket was sent to ${m} again`],
  [/^Аккаунт создан\. Администратор проверит заявку на роль «(.+)»$/, r => `Account created. An administrator will review the request for the “${r}” role`],
  [/^Вы вошли как (.+) \((.+)\)$/, (n, r) => `You signed in as ${n} (${r})`],
  [/^(.+) \(текущий статус: (.+)\)$/, (a, s) => `${a} (current status: ${s})`],
  [/^Не заполнено обязательное поле: (.+)$/, c => `Required field is empty: ${c}`],
  [/^Маршрут не найден: (.+)$/, r => `Route not found: ${r}`],
  [/^Такого письма нет\. Есть: (.+)$/, k => `There is no such email. Available: ${k}`],
  [/^Нарушено правило базы: (.+)$/, c => `Database rule violated: ${c}`],
  [/^· (.+)$/, x => `· ${x}`],

  // ---------- сообщения живых экранов ----------
  [/^Роль → «(.+)»$/, r => `Role → “${r}”`],
  [/^(.+) → роль «(.+)»$/, (n, r) => `${n} → role “${r}”`],
  [/^(.*)"reason":"([^"]*)"(.*)$/, (a, r, b) => `${a}"reason":"${r}"${b}`],
  [/^([a-z_]+): (.+)$/, (key, msg) => `${key}: ${msg}`],                                   // «email: Нужна почта вида…»
  [/^([^:→]{2,60}): (.+)$/, (a, b) => `${a}: ${b}`],                                      // «Удалён: Имя (почта)»
]
