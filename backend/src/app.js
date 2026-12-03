// Сборка Express-приложения: middleware → маршруты → 404 → обработчик ошибок.
// Порядок важен: запрос проходит эти слои СВЕРХУ ВНИЗ.
import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { query } from './db.js'
import { loadUser } from './middleware/auth.js'
import { errorHandler } from './middleware/error-handler.js'

import authRoutes from './routes/auth.routes.js'
import meRoutes from './routes/me.routes.js'
import usersRoutes from './routes/users.routes.js'
import eventsRoutes from './routes/events.routes.js'
import registrationsRoutes from './routes/registrations.routes.js'
import feedbackRoutes from './routes/feedback.routes.js'
import postsRoutes from './routes/posts.routes.js'
import templatesRoutes from './routes/templates.routes.js'
import checklistsRoutes from './routes/checklists.routes.js'
import settingsRoutes from './routes/settings.routes.js'
import adminRoutes from './routes/admin.routes.js'
import mailRoutes from './routes/mail.routes.js'

const app = express()

// 1. CORS: разрешаем фронту с localhost:5173 обращаться к API на localhost:4000
app.use(cors({ origin: config.corsOrigin }))
// 2. Разбираем JSON из тела запроса → req.body
app.use(express.json({ limit: '100kb' }))
// 3. Кто делает запрос? → req.user (или undefined для гостя)
app.use(loadUser)

// 4. Маршруты
app.get('/api/health', async (req, res) => {
  await query('SELECT 1') // заодно проверяем, что база отвечает
  res.json({ ok: true, time: new Date().toISOString() })
})

app.use('/api/auth', authRoutes)               // регистрация аккаунта, вход
app.use('/api/me', meRoutes)                   // мой профиль, мои билеты
app.use('/api/users', usersRoutes)             // пользователи (админ)
app.use('/api/events', eventsRoutes)           // ивенты
app.use('/api', registrationsRoutes)           // билеты, check-in, CRM (полные пути внутри файла)
app.use('/api/feedback', feedbackRoutes)       // отзывы
app.use('/api/posts', postsRoutes)             // лента
app.use('/api/email-templates', templatesRoutes) // шаблоны писем
app.use('/api/checklists', checklistsRoutes)   // чек-листы
app.use('/api/settings', settingsRoutes)       // настройки сайта
app.use('/api/admin', adminRoutes)             // обзор, модерация, журнал
app.use('/api/dev/mail', mailRoutes)           // демо-почта: письма показываются на сайте (только для разработки)

// 5. Никакой маршрут не подошёл
app.use((req, res) => res.status(404).json({ error: `Маршрут не найден: ${req.method} ${req.path}` }))

// 6. Любая ошибка из маршрутов приходит сюда
app.use(errorHandler)

export default app
