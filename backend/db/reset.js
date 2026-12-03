// npm run db:reset
// 1) выполняет schema.sql (удаляет и заново создаёт все таблицы)
// 2) заливает тестовые данные из seed.js
// Всё в одной транзакции: если что-то упадёт, база останется как была.
import { readFile } from 'node:fs/promises'
import { pool } from '../src/db.js'
import { seed } from './seed.js'

const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
const client = await pool.connect()

try {
  await client.query('BEGIN')
  await client.query(schema)
  const ids = await seed(client)
  await client.query('COMMIT')
  console.log('✓ База пересоздана и заполнена тестовыми данными')
  console.log('  Пользователей:', Object.keys(ids.users).length, '| Ивентов:', Object.keys(ids.events).length,
    '| Билетов:', Object.keys(ids.registrations).length, '| Постов:', Object.keys(ids.posts).length)
  console.log('  Вход: admin@picsart.academy / 123456 (и другие — см. ГАЙД.md)')
} catch (err) {
  await client.query('ROLLBACK')
  console.error('✗ Не получилось:', err.message)
  if (err.code === 'ECONNREFUSED') console.error('  PostgreSQL не запущен. Сначала: npm run db:up')
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
