import { defineConfig } from '@playwright/test'

// Отдельные порты, чтобы не конфликтовать с `mise daemons` (:8080 / :5173).
const BACKEND_PORT = 8081
const FRONTEND_PORT = 5174

// Фиксированное «сейчас» сервера: понедельник 10:00 МСК, в окне 14 дней много слотов.
const FIXED_NOW = '2026-12-07T07:00:00Z'

export default defineConfig({
  testDir: './tests',
  // Хранилище в памяти общее на все тесты: тесты занимают разные слоты и идут по очереди.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    // В CI trace пишется и для успешных прогонов: он нужен как артефакт проверки версии PR.
    trace: process.env.CI ? 'on' : 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'cd ../backend && exec ./gradlew bootRun',
      url: `http://localhost:${BACKEND_PORT}/actuator/health`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        SPRING_PROFILES_ACTIVE: 'dev',
        SERVER_PORT: String(BACKEND_PORT),
        CALENDAR_FIXED_NOW: FIXED_NOW,
      },
    },
    {
      command: `cd ../frontend && exec pnpm dev --port ${FRONTEND_PORT} --strictPort`,
      url: `http://localhost:${FRONTEND_PORT}`,
      timeout: 60_000,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: `http://localhost:${BACKEND_PORT}` },
    },
  ],
})
