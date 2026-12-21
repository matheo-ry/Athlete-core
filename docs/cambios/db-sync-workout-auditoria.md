# Auditoría de flujos antiguos · subir entrenos (base de datos)

Fecha: 2026-12-21 · Rama `db/sync-workout-auditoria`

## Qué cambió

Migración nueva `20261208130000_sync_workout_audit.sql`: redefine `sync_workout` (desde `20261125100000_warmup_sets`) y `record_missed_days` (desde `20261117100000_missed_days`). Nada se relaja: solo se pierden menos entrenos.

1. **Series que cambian de número.** (El doc del PR 230 decía que el servidor identifica la serie por `id`; no es así: la identifica por su clave única (ejercicio, calentamiento, número, lado) y el `id` solo sirve para no chocar con la clave primaria.) `on conflict` iba por (ejercicio, calentamiento, número, lado) y chocaba con la clave primaria cuando una serie cambiaba de número conservando su `id`. Ahora, antes de subir las series de un ejercicio, se borra la fila vieja de toda serie cuyo `id` ya existe en otra posición (si la subida es más reciente), así dos series pueden incluso intercambiar números. Si la subida es más vieja que lo guardado, esa serie se salta.
2. **Acceso en pausa.** Un cliente de alta cuyo `is_member` es falso (negocio suspendido o cancelado, prueba terminada, bloqueo por impago) recibe `access_paused` y no `not_allowed`. **No se acepta el entreno**, solo se distingue el error para que la app no lo descarte. Un cliente dado de baja o ajeno sigue recibiendo `not_allowed`. `src/modules/workouts/api/sync-workout-api.ts` traduce `access_paused` a `paused` (la cola lo deja pendiente con espera larga y no corta la vuelta; PR 232). El test 27 (negocio suspendido) pasa a esperar `access_paused`.
3. **Días faltados falsos.** `record_missed_days` ignora fechas que ya tienen un entreno de ese cliente en esa rutina, y `sync_workout` borra el día faltado de la fecha del entreno.
6. **Ejercicio cambiado.** Si cambia el `exercise_id` de un `workout_exercise`, se borran las series de ese ejercicio que no vienen en el envío.
9. **Calentamientos quitados.** Al borrar un calentamiento, los siguientes cambian de número y estrenan id (PR 230): la fila vieja quedaba huérfana y el coach veía uno de más. Ahora `sync_workout` borra los calentamientos de cada ejercicio del envío cuyo id no viene en el payload (solo si trae la lista `sets`). Es seguro: lo quitado nunca llegó a subirse y lo desmarcado se sigue enviando.
8. **Ejercicio del día.** `program_day_exercise_id` conserva lo que había si el envío no lo trae (antes las correcciones lo ponían a null).

## Un envío viejo no borra lo más nuevo (revisión)

- Los calentamientos ausentes solo se borran si se apuntaron hasta la última serie del envío, y no si el ejercicio viene saltado o con la lista de series vacía.
- Al cambiar de ejercicio solo se borra lo apuntado antes del `changed_at` del cambio.
- Una serie que se mueve de posición no se borra si la posición nueva ya la ocupa otra igual de nueva o más (el upsert no la sustituiría y se perdería).

## Decisiones (decididas por Claude por delegación)

- **D-aud-5.** `access_paused` se lanza solo si la persona es cliente con `status = 'active'` en ese negocio; no revela nada a quien no lo es.
- **D-aud-6.** Todo el borrado de series viejas va dentro de `sync_workout` (definer): ningún permiso nuevo.

## Tests

pgTAP `43_sync_workout_audit` (18): renumerar, intercambiar números, ejercicio cambiado, ejercicio del día, día faltado borrado y no apuntado, pausa, baja. Sin la migración fallan casi todas; quitando los límites de fecha fallan los de calentamientos, ejercicio saltado y cambio de ejercicio. Vitest: `access_paused` → `paused`.

## Lo que debe saber el siguiente

- Los set-ups (`sendSetup`) no llaman a `sync_workout`: escriben con RLS y un rechazo da 42501 (`no_access`). No pasan por `access_paused`; si hiciera falta tratar su pausa, es un cambio aparte.
- Staging necesita también esta migración (la 46).

## Deuda

- Ninguna nueva.
