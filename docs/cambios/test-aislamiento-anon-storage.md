# Red de seguridad: sin sesión, logos y SECURITY DEFINER

Fecha: 2026-12-21 · Rama `test/aislamiento-anon-storage` · Zona protegida `supabase/` (solo un test).

## Qué cambió

`supabase/tests/50_anon_and_storage_sweep.test.sql` cubre lo que el 49 dejaba fuera:

- **Sin sesión:** ninguna tabla, vista o secuencia de `public` y `private` tiene permisos para `anon`, ni se leen filas ni se escribe en ellas.
- **Funciones:** sin sesión solo se ejecutan las de la lista; toda `SECURITY DEFINER` tiene `search_path` y ninguna se deja ejecutar a `PUBLIC`.
- **Logos:** dueño, staff y cliente de B, el cliente de A y quien no tiene sesión no suben, sobrescriben, cambian, borran ni listan los archivos de A. El único espacio público es `logos`.

**No salió ninguna fuga.** Se comprobó que las caza metiendo permisos, funciones y políticas abiertas en una copia.

Público a propósito (con su motivo en el test): `email_status`, `preview_invite` y la lectura de `plan_prices`.

## Lo que debe saber el siguiente

- Algo nuevo para `anon` o un espacio público: va en su lista del test, con el motivo.
- El test pone `storage.allow_delete_query` para probar la política de borrado, que sin eso la tapa el trigger de Storage.

## Deuda

- La lectura pública de los logos por su dirección la hace el servicio de Storage, no la base: aquí solo se comprueba qué espacios son públicos.
