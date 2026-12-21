# Auditoría de las Fases 6 y 7 · base de datos (PR A)

Fecha: 2026-12-21 · Rama `db/auditoria-pase-y-cuotas`

## Qué cambió

Migración nueva `20261208110000_audit_fixes_6_7.sql` (la 44; solo hace las cosas MÁS estrictas) y test `supabase/tests/41_audit_fixes_6_7.test.sql`.

- **`private.purge_member_data`** (redefinida desde su última versión, la de `20261207120000`) ahora también pone `created_by = null` en los pases para un amigo que creó la persona purgada. Antes solo vaciaba `invited_by`: el mismo uuid quedaba en `created_by`, contra D-fase6-16. Se vacía también cuando `invited_by` ya estaba vacío.
- **`client_fees_update`** exige el flag `client_payments` (en `using` y en `with check`), igual que `client_fees_insert`. Antes, con el flag apagado, el dueño aún podía desactivar o renombrar cuotas.

## Decisiones (decididas por Claude por delegación)

- **D-aud-1.** Dos `update` separados: (a) los pases de `invited_by = p_user` se apagan y pierden `invited_by` y `created_by`; (b) cualquier otra fila con `created_by = p_user` solo pierde el uuid, sin tocar `is_active`.
- **D-aud-2.** Solo se endurece: ninguna política ni permiso se relaja; `grant update (name, is_active)` queda igual.

## Test

8 pruebas que fallan sin la migración. Casos nuevos: un código normal y uno de prueba creados por el usuario purgado siguen activos y quedan con `created_by` nulo. Con el flag encendido, el dueño sigue pudiendo renombrar y desactivar.

## Lo que debe saber el siguiente

- Staging se pone al día con `staging-al-dia.md`: ahora faltan 22 migraciones (de la 23 a la 44). Producción, solo el propietario.
- `database.types.ts` no cambia (no hay columnas nuevas).

## Deuda

- Ninguna nueva.
