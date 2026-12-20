# Pulido — los registros llevan el tipo del error, no su texto

- **Fecha:** 2026-12-20
- **PR:** rama `fix/log-sin-message`
- **Encargo:** privacidad, siguiendo D-pulido-core-2 (PR 203). `src/core` es zona protegida: el propietario autorizó terminar todo.

## Qué cambió

- Todos los registros que mandaban `error.message` (o `String(error)`) pasan a `errorName(error)` bajo la clave `errorName`: los 10 sitios del encargo (`useAuthAction`, `sentry.ts`, `client-profile-tabs`, `HomeCardContent`, `app-links`, `app-resume`, `haptics`, `local-notifications`, `native-shell`, `upload-queue`) y los que salieron al buscar en `src/app` y `src/modules` (secciones de ajustes, facturación, `LeaveCoachList`, `useDeleteAccount`, `JoinCodeView`, `RouteErrorPage`, `SignOutButton`, `query-client`, `setups-api`, hooks de entreno y de programas, Excel y tarjetas de récords…).
- Nuevo `ruleName(message)` en `core/lib/logger.ts`, para los registros de errores de la base de datos (`rule: error.message` en `programs-api`, `assignments-api`, `client-program-api` y `sync-workout-api`). Solo deja pasar el mensaje si es un nombre de regla (`program_conflict`: minúsculas y `_`); cualquier otro texto de Postgres (`invalid input syntax for type uuid: "…"`) puede llevar el dato que falló y se descarta.

## Tests

- Los tests existentes que comprobaban el texto del error comprueban ahora `{ errorName: 'Error' }` (igualdad exacta: el texto no puede colarse en el contexto).
- `native-error-logging.test.ts` (nuevo): `vibrate`, `scheduleLocalNotification` y `onAppResume` con un error cuyo texto lleva una ruta con un nombre de cliente y una clave `user.<uuid>`; lo registrado solo lleva el tipo. Con `message` en `haptics.ts` el test falla.
- `logger.test.ts`: `ruleName`.

## Decisiones

### D-pulido-log-1 · Los nombres de regla se registran solo si tienen forma de nombre de regla
- **Decisión:** `ruleName` en vez de registrar `error.message` de Supabase tal cual, o quitar la regla del todo.
- **Por qué:** el nombre de la regla ayuda a depurar (`program_conflict`) y los textos genéricos de Postgres pueden llevar datos.
- **Revisar si:** una regla nueva usa mayúsculas o espacios: no se registraría.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los hooks y pantallas de `src/app` y `src/modules` se cubren con los tests que ya existían (ajustados); solo los módulos nativos sin test propio ganan uno nuevo.
- `sentry.ts` reenvía a Sentry el mensaje del registro (texto fijo propio) y el contexto: sin cambios.
