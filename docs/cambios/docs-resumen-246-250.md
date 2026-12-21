# Resumen de #246 a #250 y cifras al día

Fecha: 2026-12-21 · Rama `docs/lote-246-250`

## Qué cambió

Solo documentación (D-153). `CONTEXTO.md` y `docs/ESTADO.md` amplían la entrada de la auditoría de #244 a #250: #246 (limpieza local al salir), #247 y #249 (cambio de cuenta, invitación vieja y recarga de `/verify`), #248 (un solo `fetchAllPages` y set-ups en pausa) y #250 (−13 % de JS al arrancar). La deuda viva de la auditoría queda con lo que sigue abierto; lo cerrado en #248 sale de la lista.

## Cifras verificadas (con `ls` en `main` tras #250)

- `supabase/migrations/`: **52** (la última, `client_access_state`).
- `supabase/tests/`: **48** archivos `.sql`.
- Staging: sigue en la migración **22 de 52**; faltan 30 (de la 23 a la 52), en `docs/cambios/staging-al-dia.md` (con la fila 52) y `docs/PANEL-PROPIETARIO.md`.

## Decisiones

Ninguna nueva; se referencian D-aud3-1 y 2, D-cambio-cuenta-1 y D-perf-1 y 2 en la lista de ESTADO.

## Deuda

- Sin cambios respecto a la lista de ESTADO («De la auditoría de flujos antiguos»).
