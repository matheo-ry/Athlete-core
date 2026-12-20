# Refactor — partir `exercise-history.ts`

- **Fecha:** 2026-12-20
- **PR:** rama `refactor/exercise-history`
- **Encargo:** estructura. Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`src/modules/progress/model/exercise-history.ts` (339 líneas) se reparte en tres archivos de la misma carpeta:

| Archivo | Qué contiene |
|---|---|
| `raw-workout-schema.ts` | Los esquemas Zod de lo que llega de Supabase (`rawWorkoutSetSchema`, `rawWorkoutExerciseSchema`, `rawWorkoutSchema`) y sus tipos. |
| `set-format.ts` | `SideLabels` y `formatSetText` (una serie en texto). |
| `exercise-history.ts` | Los tipos del historial y `groupWorkoutsByProgram` (agrupado). |

`exercise-history.ts` reexporta lo que movió, así que **ningún import cambia** y `exercise-history.test.ts` queda intacto.

## Decisiones

### D-refactor-historial-ejercicio-1 · Reexportar en vez de tocar los 28 importadores
- **Decisión:** el archivo original sigue siendo la puerta de entrada.
- **Por qué:** el PR se queda en el reparto y no choca con otros PR en curso.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Cuando convenga, apuntar los importadores al archivo nuevo y quitar la reexportación.
