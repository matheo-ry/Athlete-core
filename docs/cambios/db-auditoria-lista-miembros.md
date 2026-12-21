# Auditoría · lista de miembros del negocio

Fecha: 2026-12-21 · Rama `db/auditoria-lista-miembros`

## Qué cambió

- Migración `20261209130000_list_tenant_members.sql`: `list_tenant_members(p_tenant)` une `tenant_members` con `profiles` en el servidor y devuelve las filas ordenadas por alta y `user_id` (orden estable). `SECURITY INVOKER`: manda el RLS de siempre (el coach ve su negocio; un cliente, solo lo suyo; otra coach, nada). No concede nada nuevo.
- `listMembers` (`core/tenancy/api/tenancy-members.ts`) lee con esa función **por páginas de 1.000** hasta que una viene corta, y valida con `parseMemberList`. Antes leía `tenant_members` sin paginar (PostgREST corta en 1.000) y luego `profiles` con un `.in()` de todos los ids (414 con cientos).
- `database.types.ts` regenerado.

## Decisiones (decididas por Claude por delegación)

- **D-aud2-7.** El bucle de páginas vive en `core/tenancy` y no usa `fetchAllPages` de `programs`: `core` no puede importar de `modules/` (ARQUITECTURA §6). Si hace falta compartirlo, el sitio es `core/lib`.
- **D-aud2-8.** Si una página falla, falla toda la lista (no se devuelve una lista cortada que haría creer que faltan clientes).

## Tests

pgTAP `46_list_tenant_members` (9): nombres unidos, orden, aislamiento y 1.200 miembros más (la función devuelve todas, en páginas de 1.000 sin repetidos). Vitest `tenancy-members.test.ts`: 2.300 miembros en tres páginas, página llena exacta y fallo a mitad.

## Deuda

- `parseMembers` (versión de dos consultas) queda solo en sus tests; se puede quitar.
