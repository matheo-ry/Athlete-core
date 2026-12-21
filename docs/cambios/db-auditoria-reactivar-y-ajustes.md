# Auditoría · reactivar clientes y guardar ajustes

Fecha: 2026-12-21 · Rama `db/auditoria-reactivar-y-ajustes`

## Qué cambió

Migración `20261209110000_audit_reactivate_and_settings.sql`:

1. **`reactivate_client`** (desde `20261130140000_trials`): bloquea la fila del miembro con `for update` y no cuenta plaza si el cliente tiene `trial_ends_at` (la prueba no gasta plaza, D-fase5-11). `canReactivateClient(usage, { isInTrial })` hace lo mismo en la pantalla; `ClientStatusActions` le pasa si el cliente tiene prueba.
2. **`update_tenant_settings(p_tenant, p_patch)`**: `settings = settings || patch` en una sola sentencia, solo el dueño (`not_allowed`) y solo un objeto (`invalid_settings`). `saveSettings` (`tenancy-brand.ts`) ya no lee, mezcla y escribe: llama a la función. Dos cambios a la vez dejan de pisarse.
3. `database.types.ts` regenerado con `db:types`.

## Decisiones (decididas por Claude por delegación)

- **D-aud2-4.** Reactivar a quien tiene `trial_ends_at` salta la cuenta de plazas (también si la prueba ya terminó: sigue sin acceso por `is_member` y no ocupa plaza).
- **D-aud2-5.** `reactivate_client` ya daba `not_found` si el cliente no existe; ahora se decide con la fila bloqueada.
- **D-aud2-6.** La mezcla de ajustes es superficial (`||`), igual que antes en la app: una clave nueva sustituye a la anterior entera.

## Tests

pgTAP `45_audit_reactivate_and_settings` (11): sin la migración fallan 8. Vitest: `canReactivateClient` con prueba.

## Deuda

- `mergeTenantSettings` (`tenant-settings.ts`) ya no la usa `saveSettings`; queda solo en sus tests. Se puede quitar en una limpieza.
