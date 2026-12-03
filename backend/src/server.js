// Точка входа: npm run dev → node src/server.js
import { config } from './config.js'
import app from './app.js'

app.listen(config.port, () => {
  console.log(`✓ Event Hub API: http://localhost:${config.port}/api/health`)
})
