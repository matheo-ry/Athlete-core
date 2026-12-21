# Un solo `fetchAllPages` y limpieza de la deuda de la auditoría

Fecha: 2026-12-21 · Rama `refactor/fetch-all-pages-y-deuda`

## Qué cambió

- **(a) `fetchAllPages`, `chunk`, `PAGE_SIZE` e `IN_BATCH_SIZE` viven en `src/core/lib/fetch-all-pages.ts`** (exportados desde `@/core/lib`), donde pueden importarlos todas las capas. `programs` (`useWorkoutAlerts`, `useTrainingDaysByBlock`), `insights` (`summary-api`), `exercises` (`fetchExercises`) y `core/tenancy` (`listMembers`) lo usan en lugar de sus bucles; `programs` ya no lo exporta. Test del helper nuevo (`fetch-all-pages.test.ts`); los de cada sitio siguen igual (el de `listMembers` solo importa `PAGE_SIZE` de su nueva casa).
- **(b)** Quitados `mergeTenantSettings` y `parseMembers` (nadie los usaba: grep en `src`, `e2e` y `scripts`). El test de `parseMembers` pasa a `parseMemberList`, que es lo que sí se usa; el de `mergeTenantSettings` se borra con la función.
- **(c) Set-ups con el acceso en pausa.** Los set-ups se escriben en la tabla y el RLS rechaza con 42501 igual a quien está dado de baja que a quien tiene el acceso en pausa; la app descartaba los dos (`no_access`). Migración `20261209150000_client_access_state.sql`: `client_access_state(p_tenant)` responde `active`, `paused` o `none` sobre uno mismo (no concede nada: el RLS no cambia). `sendSetup` la consulta tras un 42501: `paused` → `'paused'` (queda pendiente), `none` → `no_access`, y si no se puede saber → `retry`. `database.types.ts` regenerado.

## Decisiones (decididas por Claude por delegación)

- **D-aud3-1.** Para los set-ups no se cambia la escritura a una función (`save_client_setup`): se mantiene la del RLS y se añade solo la lectura del estado del acceso, para tocar lo mínimo de una zona que ya tiene tests.
- **D-aud3-2.** Ante la duda sobre el estado del acceso, `retry` y no `no_access`: perder un set-up es peor que reintentarlo.

## Tests

pgTAP `48_client_access_state` (7). Vitest: `fetch-all-pages.test.ts` y los casos de `sendSetup` con el acceso rechazado. Suite de `core`, `workouts`, `exercises`, `insights`, `programs` y `clients`: 169 archivos, 1.199 tests.

## Deuda

- Ninguna nueva.
