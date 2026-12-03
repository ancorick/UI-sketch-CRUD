// Словарь перевода RU → EN. Ключ — русская строка РОВНО как в коде (без пробелов по краям), значение — английская.
// Собран из нескольких файлов по темам — так проще искать и править.
import ui from './en/ui'
import screens from './en/screens'
import notes from './en/notes'
import data from './en/data'
import server from './en/server'
import live from './en/live'
import { PATTERNS as P, NAMES as N, INITIALS as I } from './en/patterns'

export const EN = { ...ui, ...screens, ...notes, ...data, ...server, ...live }
export const PATTERNS = P
export const NAMES = N
export const INITIALS = I