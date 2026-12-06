import { defineConfig, devices } from '@playwright/test';

// Puerto propio (distinto del 5173 de `npm run dev`) y sin reutilizar servidores:
// con `strictPort`, si otro worktree ya usa este puerto el arranque falla con un
// error claro en vez de probar contra el código de otra rama. Cambia `E2E_PORT`
// para tener dos worktrees a la vez; `E2E_REUSE_SERVER=1` reutiliza uno ya levantado.
const PORT = Number(process.env.E2E_PORT ?? 5273);
const BASE_URL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

// Tests de flujos completos (e2e/), contra Supabase local. Se ejecutan en local
// y en el CI desde el PR 3.1b (ARQUITECTURA §13, trabajo "e2e" de ci.yml).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Explícitos: los tests comparten una sola base local y el auth limita por IP.
  workers: isCI ? 2 : 4,
  // 30 s por test (los flujos con varios pasos van sobrados) y 7 s por comprobación.
  timeout: 30_000,
  expect: { timeout: 7_000 },
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    // Idioma fijo: los tests buscan los textos en inglés.
    locale: 'en-US',
    trace: 'on-first-retry',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI && process.env.E2E_REUSE_SERVER === '1',
    timeout: 120_000,
  },
});
