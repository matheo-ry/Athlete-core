# Refactor — trocear `active-workout.ts`

- **Fecha:** 2026-12-20
- **PR:** #202 (rama `refactor/trocear-active-workout`)

## Qué cambió

`src/modules/workouts/model/active-workout.ts` (714 líneas) se reparte en siete archivos de menos de 170 líneas. Solo se mueve código: ninguna función cambia. `active-workout.ts` queda como barril (`export *`) para que sus 58 importadores sigan igual.

| Archivo | Qué lleva |
|---|---|
| `active-workout-schema.ts` | Esquemas Zod y tipos: `JsonValue`, `sideSchema`/`Side`, `ActiveSet`, `ActiveExercise`, `activeWorkoutSchema`/`ActiveWorkout`, `CloseReason`. |
| `active-workout-sets.ts` | Utilidades de series: `emptySet(s)`, `sidesOf`, `setNumbers`, `warmupSets`, `setCounts`, `isWeightJump`, `STEPS`, `stepValue`, `MAX_SETS`, `MAX_WARMUP_SETS`. |
| `active-workout-start.ts` | `startWorkout` con `ExerciseInfo` y `StartInput`. |
| `active-workout-edit.ts` | Cambios del entreno: `withExercise`, `SetPatch`, `changeSet`, `unmarkSet`, `addSet`, `setDayNote`, `setWorkoutNote`, `finishWorkout`, `exerciseToResume`. |
| `active-workout-warmups.ts` | Calentamientos: `addWarmupSet`, `changeWarmupSet`, `removeWarmupSet`. |
| `active-workout-sync.ts` | `toSyncPayload` (lo que espera `sync_workout`). |
| `active-workout-copy.ts` | Referencias y "Igual": `prescribedReference`, `previousSet`, `previousWarmupSet`, `copyPrevious`, `copySides`, `copySource`. |

Los tests (533 líneas) se reparten igual, sin tocar ningún `it`: `active-workout.test.ts` (inicio, unilaterales, `changeSet`, pasos, saltos de peso), `active-workout-sync.test.ts`, `active-workout-copy.test.ts` y `active-workout-warmups.test.ts`. Los datos inventados que comparten están en `active-workout-test-data.ts`. Siguen siendo 36 tests.

## Decisiones

### D-trocear-active-workout-1 · Barril en vez de cambiar 58 imports
- **Decisión:** `active-workout.ts` reexporta todas las piezas; los importadores no cambian.
- **Por qué:** 58 archivos lo importan, varios de carriles que trabajan en paralelo (`client/Exercise*`); cambiarlos todos crearía conflictos sin ganar nada.
- **Revisar si:** algún día se quiere importar cada pieza directamente.

## Lo que debe saber el siguiente

- Lo nuevo del entreno abierto va en la pieza que le toca, no en el barril.
- Las piezas se importan entre sí directamente (no por el barril) para no crear ciclos: `schema` ← `sets` ← `start`/`edit` ← `warmups`/`copy`.

## Deuda

Ninguna.
