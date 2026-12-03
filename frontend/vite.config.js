import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Прокси: запросы фронта на /api/... Vite пересылает в бэкенд (localhost:4000).
// Для браузера это «тот же сайт», поэтому не нужна настройка CORS и не важно, на каком порту запущен фронт.
const proxy = { '/api': { target: 'http://localhost:4000', changeOrigin: true } }

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },   // npm run dev
  preview: { port: 4173, proxy },  // npm run preview (собранная версия)
})
