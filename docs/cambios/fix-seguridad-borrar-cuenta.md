# fix — seguridad al borrar la cuenta

- **Fecha:** 2026-11-30
- **PR:** (rama `fix/seguridad-borrar-cuenta`)

## Qué cambió

Arreglos que salieron de revisar la seguridad de la Fase 4 (borrado, exportación y las RLS de `workout_note` y `warmup_sets`). La migración nueva es `20261130100000_fix_delete_account.sql` y su test, `supabase/tests/25_fix_delete_account.test.sql`. Sin la migración, el test falla en 6 de sus 13 comprobaciones; las otras 7 protegen contra regresiones.

1. `delete_my_account` borraba las filas de `private.rate_limit_hits` con la clave equivocada (el uuid a secas). La clave real es `'user:' || uuid`, así que no borraba ninguna y quedaban para siempre.
2. `delete_my_account` ahora bloquea las filas de sus negocios en `tenants` antes de comprobar si quedan clientes activos.
3. `has_health_consent` ya no responde por cualquier `(negocio, usuario)`: antes, cualquiera con sesión podía preguntar si otra persona había dado su consentimiento de salud.
4. `export_my_data` saca las series en un orden fijo: el calentamiento primero y después por número y por lado. El calentamiento y las series efectivas comparten `set_number`, y antes salían en un orden al azar.

## Decisiones

### D-fix-borrar-cuenta-1 · Bloquear `tenants` para cerrar la carrera con un alta
- **Decisión:** `delete_my_account` hace `select … from tenants … for update` antes de comprobar los clientes y de bloquear `tenant_members`. `join_tenant_with_code` no cambia: ya bloqueaba esa fila con `for update` antes de dar de alta.
- **Por qué:** bloquear solo las filas que ya existían en `tenant_members` no impide que se inserte una nueva. Un cliente que se unía justo entre la comprobación y el `delete from tenants` se borraba en cascada sin aviso. Con las dos funciones esperando la misma fila, o el alta espera y falla, o entra antes y la comprobación la ve.
- **Revisar si:** otra función empieza a dar de alta clientes sin bloquear la fila de `tenants`.

### D-fix-borrar-cuenta-2 · Quién puede preguntar por el consentimiento de salud
- **Decisión:** `has_health_consent` responde solo si quien llama es la propia persona, o es `owner`/`staff` de ese negocio. Sin sesión (`auth.uid()` nulo: seed, servidor) responde como antes. `anon` sigue sin permiso de ejecución.
- **Por qué:** con la RLS de salud (D-126) y los triggers de las notas basta: el cliente escribe lo suyo y el coach lee lo de su negocio.

## Lo que debe saber el siguiente

- Los triggers de las notas (`day_note` y `workouts.note`) llaman a `has_health_consent` con la sesión de quien escribe. Si en el futuro alguien que no es el cliente escribe una nota (un coach o un proceso con sesión), le saldrá `health_consent_required`. En los tests, limpia `request.jwt.claims` antes de insertar datos como `postgres`.
- La carrera de D-fix-borrar-cuenta-1 no se puede probar en una sola sesión de pgTAP. El test solo comprueba que el código de la función bloquea `tenants` antes de la comprobación.
- **Dos puntos de la revisión no necesitaban código:**
  - "Quitar `meta.client_id` de `audit_log`" era un falso positivo: ese `client_id` está en lo que devuelve `assign_program`, no en el registro. El registro usa `user_id`, que ya se borra.
  - "Borrar el logo de Storage" ya estaba hecho en el PR 4.4b (`src/app/useDeleteAccount.ts`, con tests en `DeleteAccountSection.test.tsx`).

## Preguntas para el propietario

1. **¿La exportación de un coach debe incluir su negocio? (RGPD, derecho de acceso).** Hoy `export_my_data` solo saca las filas propias, y a un coach no le salen su marca, sus plantillas (`client_id is null`) ni sus ejercicios propios. **Recomendación:** sí. Añadir una sección `owned_businesses` con la marca, las plantillas, los ejercicios propios y los códigos. Sin datos de sus clientes: esos son de cada cliente.
2. **Email del autor en los commits.** El repo es público y todos los commits llevan el email personal del propietario. **Recomendación:** de aquí en adelante, usar el email noreply de GitHub (`git config user.email <id>+<usuario>@users.noreply.github.com`) y activar "Block command line pushes that expose my email". No reescribir el historial: es irreversible y el email ya está publicado.

## Deuda

- Al borrar un negocio, los logos de un coach que el móvil no consiguió quitar (fallo de red) se quedan en el bucket público. Una tarea de servidor que limpie las carpetas `logos/<tenant_id>/` de negocios que ya no existen lo resolvería.
