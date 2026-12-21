import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// La versión que se publica, para que Sentry agrupe los errores por versión:
// "athlete-core@0.1.0+abc1234". El commit lo da el CI o Cloudflare; en local,
// "dev". Es solo un texto: no cambia nada más del build.
const packageVersion = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;
const commit = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || 'dev').slice(0, 7);

export default defineConfig({
  define: {
    'import.meta.env.VITE_APP_RELEASE': JSON.stringify(`athlete-core@${packageVersion}+${commit}`),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    // Una sola copia de React: sin esto, el optimizador de Vite empaqueta dos al
    // añadirse `motion` y la app se rompe con "Invalid hook call" (D-ux1-2).
    dedupe: ['react', 'react-dom'],
    // El alias "@/" apunta a "src/". Tiene que coincidir con "paths" de
    // tsconfig.app.json y con scripts/eslint-alias-resolver.cjs.
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Las librerías van en archivos aparte del código de la app: cambian
        // mucho menos, así el navegador las reutiliza entre versiones.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              priority: 3,
            },
            // Sentry solo se descarga si hay DSN (D-fase4-12, D-4.1-6): en su
            // propio archivo, fuera de `vendor`, que se carga siempre al arrancar.
            // Por debajo de `react`, para no arrastrar React a este archivo.
            { name: 'sentry', test: /node_modules[\\/]@sentry[\\/]/, priority: 2 },
            // El Excel (y `fflate`, que solo usa él) se baja al exportar: aparte de `vendor`,
            // que se carga siempre al arrancar (D-perf-1).
            { name: 'excel', test: /node_modules[\\/](write-excel-file|fflate)[\\/]/, priority: 2 },
            // `motion` queda fuera de `vendor` a propósito: así sus funciones de animación, que se
            // cargan con `import()`, salen en su propio archivo y no con el arranque (D-perf-1).
            {
              name: 'vendor',
              test: /node_modules[\\/](?!(motion|framer-motion|motion-dom|motion-utils)[\\/])/,
              priority: 1,
            },
          ],
        },
      },
    },
  },
  test: {
    maxWorkers: '50%',
    // Dos grupos de tests unitarios. Los de flujos completos (e2e/) los ejecuta
    // Playwright, no Vitest.
    projects: [
      {
        // La app: cada test vive junto al archivo que prueba y se ejecuta en un
        // navegador simulado.
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
          css: false,
          testTimeout: 10000,
          // Las variables de Supabase son obligatorias (D-025). Los tests no hablan
          // con ninguna base de datos (usan un AuthService falso): basta con que
          // tengan un valor válido.
          env: {
            VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
            VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
          },
        },
      },
      {
        // Las Edge Functions (supabase/functions/_shared): lógica pura con
        // `fetch` y Web Crypto, sin Deno ni red. Se ejecutan en Node (PR 5.15).
        extends: true,
        test: {
          name: 'functions',
          environment: 'node',
          include: ['supabase/functions/**/*.test.ts'],
        },
      },
      {
        // Las herramientas del repositorio (por ejemplo, el test de las
        // fronteras de arquitectura): se ejecutan en Node, sin navegador.
        extends: true,
        test: {
          name: 'tooling',
          environment: 'node',
          include: ['scripts/**/*.test.mjs'],
        },
      },
    ],
  },
});
