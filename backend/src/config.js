// Все настройки сервера берутся из файла .env (его читает Node: флаг --env-file=.env в package.json).
export const config = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Демо-почта (экран «Почта (демо)», /api/dev/mail): письма видны на сайте без входа. На настоящем сервере — false.
  demoMailbox: process.env.DEMO_MAILBOX !== 'false',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim()),
}

if (!process.env.DATABASE_URL || !config.jwtSecret) {
  console.error('✗ В .env нет DATABASE_URL или JWT_SECRET. Скопируй .env.example в .env')
  process.exit(1)
}
