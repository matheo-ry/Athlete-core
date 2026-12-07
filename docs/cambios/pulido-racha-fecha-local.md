# Pulido — la racha usa la fecha local y el test AC2 deja de depender de hoy

- **Fecha:** 2026-12-07
- **PR:** rama `fix/racha-fecha-local`
- **Encargo:** lote de pulido (tests estables, parte de la racha).

## Qué cambió

- `motivation.ts`: nuevo `localDateString()` (YYYY-MM-DD en la zona del dispositivo). `calculateStreakAndTracker` y `calculateMotivation` lo usan como «hoy» en vez de la fecha UTC. Antes, quien entrenaba de noche en América veía cambiar la semana de su racha horas antes.
- Test que falla sin el arreglo: «"hoy" es la fecha local del cliente, no la de UTC» (`motivation.test.ts`, domingo 23:30 en Los Ángeles).
- `MotivationUI.test.tsx`: se fija la fecha (27 nov 2026) para que el caso AC2 no se rompa al pasar la semana de los datos de ejemplo (se rompía desde el lunes 2026-12-07 y bloqueaba todos los push).
- `src/test/setup.ts`: `TZ=Europe/Madrid` para todos los tests unitarios (mismos resultados en el portátil y en el CI).

## Decisiones

### D-pulido-racha-1 · TZ fijada en el setup, no en la configuración raíz
- **Decisión:** `vi.stubEnv('TZ', …)` en `src/test/setup.ts`.
- **Por qué:** no toca `vite.config.ts` (zona protegida) y vale igual para cada archivo de test.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Otros usos de `new Date().toISOString().slice(0, 10)` como «hoy» fuera de `motivation.ts` no se han revisado.
