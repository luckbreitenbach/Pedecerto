import { defineConfig, devices } from '@playwright/test'

const porta = 4173
const baseURL = `http://127.0.0.1:${porta}`

// URL e chave fictícias, usadas somente para os testes E2E.
// Todas as chamadas a esse host são interceptadas em e2e/fixtures.ts
// (page.route) e respondidas com mocks: nenhum banco real é acessado,
// nenhuma credencial real é usada e não há chave service_role.
export const SUPABASE_E2E_URL = 'https://pedecerto-e2e.supabase.co'
export const SUPABASE_E2E_ANON_KEY = 'chave-anon-ficticia-e2e'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    headless: true,
    // Opcional: permite usar um Chromium já instalado na máquina
    // (PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/caminho/do/chrome) em vez
    // do navegador baixado pelo `playwright install`.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    {
      name: 'celular-360',
      use: {
        ...devices['Pixel 5'],
        viewport: { width: 360, height: 740 },
      },
    },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${porta} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: SUPABASE_E2E_URL,
      VITE_SUPABASE_ANON_KEY: SUPABASE_E2E_ANON_KEY,
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE_E2E_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_E2E_ANON_KEY,
    },
  },
})
