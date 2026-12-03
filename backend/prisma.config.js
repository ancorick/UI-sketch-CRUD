// Конфигурация Prisma — нужна только для Prisma Studio (просмотр базы в браузере).
// Само приложение ходит в базу через библиотеку pg (src/db.js), Prisma к нему не подключена.
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Адрес базы берём из того же .env, что и бэкенд (npm-скрипты запускаются с --env-file=.env)
  datasource: { url: process.env.DATABASE_URL },
})
