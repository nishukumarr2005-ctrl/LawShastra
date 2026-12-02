import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    watch: {
      // The backend lives under client/server. Its D1 SQLite WAL files change
      // on every API request, so watching them makes Vite full-reload the page
      // in a loop (reload -> API call -> DB write -> reload...). Ignore it.
      ignored: ['**/server/**', '**/.wrangler/**', '**/node_modules/**'],
    },
  },
  // @ts-expect-error vitest config extension
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['server/**', 'node_modules/**', '.git/**'],
  },
})


