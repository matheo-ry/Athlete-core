# Auditoría de flujos: pérdidas de entrenos en el cliente (puntos 1 y 7)

- **Fecha:** 2026-12-21
- **Rama:** `fix/calentamientos-renumerar`

## Qué cambió

1. **Quitar un calentamiento renumera con ids nuevos** (`workouts/model/active-workout-warmups.ts`). Antes, al quitar un calentamiento sin apuntar entre dos apuntados, el que quedaba se renumeraba conservando su id; el servidor identifica la serie por su clave única (ejercicio, calentamiento, número, lado), no por id, y el id repetido en otra posición chocaba por clave primaria (23505), dejando el entreno `invalid` para siempre. Ahora `removeWarmupSet` recibe un generador de ids y cada calentamiento que cambia de número estrena id; el que no cambia lo conserva. De paso se renumera por el número que tenían (las nuevas se insertan al principio de la lista, y renumerar por posición invertía el orden).
2. **Cerrar encola antes de borrar** (`workouts/api/useActiveWorkout.ts`). Al cerrar, la copia local se borraba antes de encolar el cierre: si la cola fallaba, el entreno desaparecía. Ahora se encola primero y se borra después.

Tests: "quitar el 2 entre el 1 y el 3 apuntados" (ids, orden, datos conservados, sin ids repetidos) y `useSaveActiveWorkout.test.tsx` (orden encolar→borrar y que, si encolar falla, no se borra). Probados con mutantes.

## Decisiones

### D-aud-cliente-1 · Id nuevo solo para las series que cambian de número
- El servidor ya se corrige por su lado (carril A); el cliente evita el choque de raíz.

### D-aud-cliente-2 · Si encolar falla, el entreno sigue en el teléfono
- La mutación falla (no se traga el error) y la copia local queda para reintentar.

## Deuda

- Ninguna nueva.
