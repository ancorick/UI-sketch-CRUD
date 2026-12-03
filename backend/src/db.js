// Подключение к PostgreSQL через библиотеку pg.
// Pool = «пул» готовых соединений: не открываем новое соединение на каждый запрос.
import pg from 'pg'

const { Pool, types } = pg

// Тип DATE (код 1082) отдаём строкой '2026-12-12' как есть.
// Иначе pg превратит дату в JS Date и из-за часового пояса она может «съехать» на день.
types.setTypeParser(1082, value => value)

export const pool = new Pool({ connectionString: process.env.DATABASE_URL })

// Обычный запрос: query('SELECT * FROM users WHERE id = $1', [5])
// $1, $2 ... — параметры. Значения НИКОГДА не вклеиваем в строку SQL руками — это защита от SQL-инъекций.
export const query = (text, params) => pool.query(text, params)

// Транзакция: несколько запросов, которые выполняются «все или ни одного».
// Пример: проверить, что есть места, и записать билет — между этими шагами никто не должен влезть.
export async function tx(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
