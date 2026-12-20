# Refactor — sacar la tarjeta de entreno de `ClientWorkoutsPage`

- **Fecha:** 2026-12-20
- **PR:** rama `refactor/client-workouts-card`
- **Encargo:** bloque de estructura, punto 22. Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`ClientWorkoutsPage.tsx` pasa de 264 a unas 95 líneas y se queda con lo que coordina: cargando, error, vacío, qué tarjetas están desplegadas y el diálogo de corrección. Salen a `src/modules/workouts/client/`:

| Archivo | Qué contiene |
|---|---|
| `WorkoutHistoryCard.tsx` | La tarjeta de un entreno: día, marcas (rutina anterior, editado, pendiente de subir), fecha, series, duración y botones. |
| `WorkoutHistoryDetail.tsx` | El detalle desplegado: nota del entreno, ejercicios, series y notas. |

`useExerciseOptions` y `useSetFormat` se quedan en `ClientWorkoutsPage` (siempre montada) y llegan al detalle como props `exercisesById` y `setFormat`: si vivieran en el detalle, la consulta de ejercicios solo arrancaría al desplegar y el detalle pintaría "Ejercicio desconocido" hasta que llegara. Test nuevo: la consulta se pide al abrir la página con todo plegado (falla con los hooks en el detalle).

Textos, claves i18n, `data-testid` y orden son los mismos; los tests de `ClientWorkoutsPage.test.tsx` pasan sin tocarlos.

## Decisiones

### D-refactor-historial-1 · La tarjeta recibe datos ya calculados
- **Decisión:** la página calcula `isPrevious`, `isPendingUpload` y `allowCorrection` y se los pasa a la tarjeta; la tarjeta solo pinta.
- **Por qué:** la lógica de qué se muestra queda donde están los datos del historial y la tarjeta es fácil de probar sola.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Las piezas nuevas se prueban a través de `ClientWorkoutsPage.test.tsx`; no tienen test propio.
