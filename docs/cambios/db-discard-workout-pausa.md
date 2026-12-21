# discard_workout con el acceso en pausa

Fecha: 2026-12-21 · Rama `db/discard-workout-pausa`

## Qué cambió

- Migración `20261208140000_discard_workout_paused.sql`: `discard_workout` lanza `access_paused` (igual que `sync_workout`) para un cliente de alta con el acceso parado; antes daba `not_allowed` y la app apartaba el descarte. Baja o ajeno sigue con `not_allowed`. Nada se relaja.
- La app no necesita cambios: `sendWorkout` pasa los dos RPC (subir y descartar) por `uploadResultFor`, que ya traduce `access_paused` a `paused` (cola pendiente con espera larga).  El caso ya está cubierto por el test de `uploadResultFor`.
- Corregido `db-sync-workout-auditoria.md`: `access_paused` → `paused` y la lista de tests que fallan sin el arreglo.

## Decisiones (decididas por Claude por delegación)

- **D-aud-7.** Misma comprobación que `sync_workout` (cliente `active` del negocio) para no revelar nada a quien no lo es.

## Tests

pgTAP `43_sync_workout_audit` (18): suspendido → `access_paused` al descartar; baja → `not_allowed`.

## Deuda

- Ninguna nueva.
