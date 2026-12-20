# Tests 3 — Estabilidad de los e2e

Fecha: 2026-12-06 · Rama: `fix/e2e-estabilidad`

## Qué cambió

- `expectNotice(page, texto)` en `e2e/helpers.ts`: filtra las zonas `status` por texto. Sustituye ~30 `getByRole('status')` sin filtrar en 11 specs.
- `playwright.config.ts`: workers explícitos (4 local, 2 CI), `timeout` 30 s, `expect` 7 s, `actionTimeout` 10 s, `navigationTimeout` 20 s.
- Puerto propio `5273` (`E2E_PORT`) y sin reutilizar servidores salvo `E2E_REUSE_SERVER=1`. Documentado en `e2e/README.md`.
- `join.spec.ts`: la baja de Norte Strength se hace en `afterEach`, también si el test falla.
- `program-client-tab.spec.ts`: `p_today` en fecha local, no UTC. `home-cards.spec.ts` ya usaba fecha local; no necesitó cambios.

## Decisiones

- D-tests-3-1: puerto por defecto 5273 en vez de uno derivado del worktree; un choque falla con error claro (`--strictPort`) y se resuelve con `E2E_PORT`.
- D-tests-3-2: la limpieza de `join.spec` anota un aviso en el test si la baja falla (p. ej. nunca llegó a unirse) en vez de un `catch` vacío.
- Los redirects de auth en `supabase/config.toml` siguen en 5173; los tests entran con códigos por email, no con enlaces, así que el puerto no les afecta.

## Para el siguiente

- No se hace e2e contra la app compilada (necesita decisión del propietario).

## Deuda

- Los workers dependen de que el límite de auth por IP no se alcance; si aparece "Demasiados intentos", bajar workers.
