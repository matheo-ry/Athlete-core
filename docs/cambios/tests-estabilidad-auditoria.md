# Auditoría de estabilidad de Vitest

- **Fecha:** 2026-12-07 · **Rama:** `fix/auditoria-vitest`

## Qué se hizo

Tres pasadas completas de `npx vitest run --sequence.shuffle` (orden aleatorio) sobre `main` con la máquina cargada (otros chats ejecutando Vitest, Supabase y Playwright a la vez).

| Pasada | Semilla | Resultado |
|---|---|---|
| 1 | 1796598614432 | 2 fallos de 1397 |
| 2 | 1796598919630 | los mismos 2 fallos |
| 3 | 1796599228823 | 1397 de 1397 |

Los dos fallos salieron con semillas distintas y pasan solos (20 de 20), así que **no dependen del orden: dependen de la carga**.

## Qué fallaba y qué se arregló

- `SignupPage.test` («si se cerró la app antes de confirmar…»): `findByRole('heading', { name: 'Confirm your email' })` agotaba los 3 s de `asyncUtilTimeout` mientras la ruta perezosa cargaba con la máquina saturada. **Arreglo:** `asyncUtilTimeout` pasa de 3000 a 5000 ms en `src/test/setup.ts` (sigue por debajo de `testTimeout`, 10 s). No se toca `testTimeout` (D-tests-2-1: no hizo falta).
- `ProgramEditorPage.test` («sin cambios, sale sin preguntar»): comprobaba la ruta justo después del clic, sin esperar a la navegación. **Arreglo:** `waitFor`, como ya hace el test vecino.

## Menores de la revisión del PR 170/173

- `BillingPage.test`: los espías de `window.setTimeout/clearTimeout` se restauran en `finally`, también si el test falla.
- `FinishedScreen.test`: comprobado con un mutante (`setSkipped(true)` → `setSkipped(false)`): el test falla, así que el negativo comprueba algo real. El mutante no se ha dejado en el código.
- `AssignDialog` y `TemplateListPage` buscan el aviso con regex (`findByText(/…/)`): con el texto exacto `findByText` no encontraba el aviso (su texto no es un nodo de texto limpio dentro de la zona `status`), y el regex fija solo la parte que decide el test.
- `waitForQueriesSettled` solo vale para consultas del `QueryClient` del test (avisado en su comentario).

## Qué queda

- Con la máquina muy cargada pueden aparecer otros tests con `findBy` de 3 a 5 s; si pasa, mirar primero si espera una ruta perezosa.
- No se ha medido con más de 3 pasadas ni con `--pool` distinto.
