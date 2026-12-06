import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // API_PROXY_TARGET переопределяет адрес бэкенда (e2e поднимает его на другом порту).
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8080' },
  },
  test: {
    environment: 'jsdom',
    globalSetup: ['test-global-setup.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
})
