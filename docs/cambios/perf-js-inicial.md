# Menos JS en el arranque: Excel y animaciones se bajan cuando hacen falta

Fecha: 2026-12-21 · Rama `perf/js-inicial`

## Qué cambió (sin cambiar el comportamiento)

El build metía todo `node_modules` en un archivo `vendor` que se descarga siempre al arrancar, aunque lo usara una sola pantalla. Se sacan dos cosas:

1. **Excel** (`write-excel-file` y `fflate`, que solo usa él): `useExportWorkoutsExcel` hace `import('../model/export-excel')` al pulsar «Descargar Excel», y el build lo deja en su propio archivo `excel` (`vite.config.ts`, grupo antes de `vendor`).
2. **Animaciones de `motion`**: `RootLayout` pasa a `LazyMotion` con las funciones (`domMax`, las de animación de diseño que usa la barra de navegación) cargadas con `import()` desde `src/app/motion-features.ts`, y `ShellNavLink` usa `m.*` en lugar de `motion.*`. `motion` sale del grupo `vendor` para que ese `import()` dé su propio archivo. Hasta que llegan (tras pintar), la barra se ve igual, solo sin animar.

Sentry ya iba aparte (`import()` solo con DSN, D-fase4-12) y no se toca. No hay service worker en el proyecto; en la app del móvil los archivos van dentro del paquete, así que lo que se usa entrenando sin red (`WorkoutPage`, la cola, `offline-snapshot`) no cambia: no pasa por nada de lo movido.

## Cifras (`npm run build`, JS que carga `index.html`: script + `modulepreload`, gzip)

| | Antes | Después |
|---|---|---|
| `vendor` | 671,7 kB · 194,0 kB gzip | 462,4 kB · 128,8 kB gzip |
| `index` (app) | 160,5 kB · 40,2 kB gzip | 183,7 kB · 50,5 kB gzip |
| **Total del arranque** | **1.367,9 kB · ≈407,8 kB gzip** | **1.186,6 kB · ≈354,4 kB gzip** |
| Archivos nuevos, no precargados | — | `excel` 70,3 kB (19,5 gzip) · `motion-features` 101,3 kB |

Bajan **−13 %** en bruto y en gzip. (Los dos extremos se midieron con el mismo script; el «antes» sale de `main` en `dd9a6`.) El archivo `sentry` (464,9 kB) sigue sin precargarse.

## Decisiones (decididas por Claude por delegación)

- **D-perf-1.** `vite.config.ts` (zona protegida) se toca porque la tarea pide justo esto: sin sacar esas librerías del grupo `vendor`, el `import()` no sirve de nada.
- **D-perf-2.** No se pasan a perezosas las rutas de `app/` (facturación, legales, crear negocio…): ahorrarían poco (los textos legales van en los JSON de idioma) y tocan la carga de pantallas que se abren sin red en el navegador. Se puede hacer más adelante si hace falta.

## Tests

El test de «Descargar Excel» (`ClientProgressPage.test.tsx`) espera la llamada con `waitFor`, porque el `import()` la retrasa un instante; ninguna comprobación se quita. Suites de `app` y `progress`: 64 archivos, 481 tests.

## Deuda

- `zod` (361 kB en bruto) y `@supabase/*` (~800 kB en bruto) siguen en el arranque: hacen falta para entrar. Lo único grande que queda de verdad prescindible es `@supabase/realtime-js`, que el cliente trae de serie.
