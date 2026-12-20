# Pulido de errores y registros (bloque 2)

- **Fecha:** 2026-12-07 · **Rama:** `fix/errores-y-logs`

## Qué cambió

- **Ítem 28:** `sendSetup` valida el payload de la cola con Zod (`safeParse`) en vez de `as`. Uno mal formado devuelve `'invalid'` (rechazado, con aviso en el registro) en lugar de `'retry'`, que al ir en orden bloqueaba los entrenos de detrás. El `catch` registra un aviso con el mensaje (solo el código del error, nunca el texto del set-up). Test: payload `{ exerciseId: 7 }` → `'invalid'` y sin llamar a Supabase.
- **Ítem 29:** `useExportWorkoutsExcel` ya no pasa el objeto de error entero al logger (un `PostgrestError` trae `details` con valores de filas de datos de salud y el logger los manda a Sentry; de un `Error` real llegaba `{}`). Ahora `{ message }`. Test nuevo del hook.

## Ya resuelto antes (comprobado en `main`)

- **Ítem 31:** `SignOutButton` (PR 175 y 180) y `HealthDataSection` ya registran el error. Queda `core/tenancy/HealthConsentPromptProvider.tsx` (línea ~77, `.catch(() => setFailure('error'))`): es zona protegida (`src/core/`), anotado como deuda.
- **Ítem 32:** `useExerciseSetups` ya registra ambos `catch` con `logger.warn`.

## Claves del historial (PR 191)

`progress/i18n/plurals.test.ts` fija los valores reales de `progress.history.sideRight`, `sideLeft` y `noRoutine` en ambos idiomas y comprueba que `useClientProgress` las pide, para que una errata no deje la app enseñando la clave cruda con la suite en verde.

## Deuda

- `HealthConsentPromptProvider`: registrar el error al dar el consentimiento de salud (protegido).
