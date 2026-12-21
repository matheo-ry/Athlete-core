# Red de seguridad del aislamiento entre negocios

Fecha: 2026-12-21 · Rama `test/aislamiento-automatico` · Zona protegida `supabase/` (solo un test).

## Qué cambió

`supabase/tests/49_tenant_isolation_sweep.test.sql` recorre, leyendo el catálogo, las tablas de `public` con `tenant_id` (23 hoy) y las funciones `SECURITY DEFINER` con `p_tenant`/`p_tenant_id`, y ataca los datos del negocio A como dueño, staff y cliente del negocio B:

- tablas: `select`, `insert` de una copia de una fila de A, `update` (columna a columna y llevándose filas propias a A) y `delete`, con y sin filtro;
- funciones: con identificadores reales de A; deben responder `not_allowed`/`not_found` o nada, sin cambiar ninguna fila de A.

**No salió ninguna fuga.** Se comprobó que el test sí las caza metiendo políticas y funciones abiertas a propósito en una copia.

## Lo que debe saber el siguiente

- Tabla nueva con `tenant_id`: añade su fila de A en «Filas de A» del test; si no, falla.
- Función nueva: si usa un parámetro con nombre nuevo, dale valor en `args`. Sin permiso para `authenticated`, va en `not_callable` con su motivo. Una respuesta propia que signifique «nada», en `empty_answers`.
- No sustituye a los tests de cada tabla: no prueba el aislamiento entre clientes del mismo negocio.

## Decisiones (decididas por Claude por delegación)

- **D-aisla-1** · Las filas de A se escriben a mano y el test obliga a tener una por tabla: generarlas solas chocaría con las restricciones de cada tabla.
- **D-aisla-2** · `client_access_state` responde `none` sobre cualquier negocio ajeno: cuenta como «nada».

## Deuda

- Fuera del barrido: funciones que no reciben el negocio (`can_manage_logo`, las de cuenta), el almacenamiento de logos y el usuario sin sesión.
