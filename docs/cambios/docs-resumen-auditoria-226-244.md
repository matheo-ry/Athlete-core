# Resumen de la auditoría de flujos antiguos (#226 a #244) y cifras al día

Fecha: 2026-12-21 · Rama `docs/lote-auditoria-resumen`

## Qué cambió

Solo documentación (D-153: al cerrar el lote, un PR de Claude lo resume):

- `CONTEXTO.md` y `docs/ESTADO.md`: línea nueva en «Dónde estamos»/registro con los PR #226 a #244 agrupados (entrenos, cuenta y salud, clientes y ajustes, Resumen y radar) y cifras al día.
- `docs/cambios/staging-al-dia.md` y `docs/PANEL-PROPIETARIO.md`: staging pasa a «de la 23 a la 51» (29 migraciones) y 47 archivos de tests; se añaden a la guía las migraciones 38 a 51.
- `supabase/README.md`: 51 migraciones y 39 archivos de tests desde el `09`.

## Cifras verificadas (con `ls` en `main` tras el #243)

- `supabase/migrations/`: **51** archivos (había 45 al cerrar la Fase 7; añadidas: `sync_workout_audit`, `discard_workout_paused`, `audit_reactivate_and_settings`, `audit_account_and_consent`, `list_tenant_members` y `health_consent_own_row`).
- `supabase/tests/`: **47** archivos `.sql` (43 a 47: `sync_workout_audit`, `audit_account_and_consent`, `audit_reactivate_and_settings`, `list_tenant_members`, `health_consent_own_row`; el `42` ya contaba).
- `docs/cambios/`: 155 archivos con el de este PR.

## Decisiones

Ninguna nueva. Las de la auditoría están en cada archivo: D-aud-5 y D-aud-6 (`db-sync-workout-auditoria.md`), D-aud-7 (`db-discard-workout-pausa.md`), D-aud2-1 a D-aud2-3 (`db-auditoria-cuenta-y-consentimiento.md`, con D-aud2-2 corregida), D-aud2-4 a D-aud2-6 (`db-auditoria-reactivar-y-ajustes.md`), D-aud2-7 y 8 (`db-auditoria-lista-miembros.md`) y D-aud2-9 (`db-consentimiento-propio-archivado.md`).

## Lo que debe saber el siguiente

- Staging sigue en la migración 22: la guía única es `staging-al-dia.md` (`--dry-run` primero).
- Las migraciones nuevas solo endurecen o añaden funciones; ningún flag cambia y no hay pagos ni cuentas reales.

## Deuda

- `mergeTenantSettings` y `parseMembers` ya solo se usan en sus tests (`db-auditoria-reactivar-y-ajustes.md`, `db-auditoria-lista-miembros.md`).
