import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@supabase')) return 'supabase'
          if (id.includes('node_modules/react-router')) return 'router'
          if (
            id.includes('node_modules/react/')
            || id.includes('node_modules/react-dom/')
          ) return 'react'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Os testes ponta a ponta (Playwright) rodam com `npm run e2e`,
    // fora do Vitest e fora do build.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
})
