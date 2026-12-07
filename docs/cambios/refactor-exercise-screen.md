# Refactor — trocear `ExerciseScreen.tsx`

- **Fecha:** 2026-12-07
- **PR:** rama `refactor/exercise-screen`
- **Encargo:** lote de pulido, grupo producto (j). Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`ExerciseScreen.tsx` pasa de 467 a unas 280 líneas. Salen a archivos propios de `src/modules/workouts/client/`:

| Archivo | Qué contiene |
|---|---|
| `ExerciseNav.tsx` | La barra de ejercicios (hechos, actual, pendientes). |
| `ExerciseHeader.tsx` | Grupo, nombre, «en lugar de…», nota del coach e instrucciones. Recibe el set-up como hijo. |
| `SetupField.tsx` | El set-up compartido (con su borrador y su guardado al salir del campo). |
| `ExerciseSets.tsx` | La lista de series y «Añadir serie». |
| `DayNoteField.tsx` | La nota del día (con el permiso de salud, D-126). |
| `ExerciseStepper.tsx` | «Anterior» y «Siguiente». |

El estado de los borradores del set-up y de la nota pasa a vivir en su campo, con la misma regla de reinicio que antes (cambia el valor guardado o el ejercicio). Los textos, claves, `data-testid` y orden de la pantalla son los mismos. `ExerciseScreen` conserva lo que coordina: guardar, descanso, avance automático, deslizar y cambiar de ejercicio.

## Decisiones

### D-refactor-ejercicio-1 · Componentes sin lógica nueva
- **Decisión:** cada pieza recibe datos y funciones; ninguna llama a la base de datos ni a `save` por su cuenta.
- **Por qué:** las pantallas solo componen y el cableado queda en un único sitio.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- `ExerciseScreen.tsx` sigue algo por encima de 250 líneas (la sección de calentamiento y los atajos de `apply` siguen dentro).
- Las piezas nuevas se prueban a través de `ExerciseScreen.test.tsx` y los e2e; no tienen test propio.
