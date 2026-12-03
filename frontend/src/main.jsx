import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// Шрифты дизайна v2 — те же, что в Marketing Hub (вариативные, лежат локально, интернет не нужен).
// Браузер скачивает файл шрифта, только когда он реально используется, то есть при включённом дизайне.
import '@fontsource-variable/manrope'
import '@fontsource-variable/noto-sans-armenian'

import './sketch.css'    // серый скетч: структура (всегда)
import './design-v2.css' // дизайн v2: работает только при data-design="v2"

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
