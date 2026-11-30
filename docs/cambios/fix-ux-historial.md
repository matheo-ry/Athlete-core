# fix — UX del historial de entrenos y de la corrección

- **Fecha:** 2026-11-30
- **PR:** rama `fix/ux-historial` (PR B de la auditoría de UX y accesibilidad), apilado sobre `fix/ux-inicio-y-entreno`

## Qué cambió

- **Corregir un entreno (D-124)** respeta la unidad del cliente: quien usa lb ve y escribe lb, y se guarda en kg. Antes se guardaba en kg lo que se escribía en lb. Los números se validan con Zod (`parseCorrectionInput`): sin negativos, reps enteras, intensidad de 0 a 10, coma decimal aceptada.
- El diálogo de corrección se divide en `CorrectionNumberField`, `CorrectionExerciseCard` y el diálogo. Ahora los campos tienen etiquetas asociadas, 44 px de alto y 16 px de letra (sin zoom en iOS), el botón de cerrar es de 44 px y el texto de ayuda "RIR" ya no está escrito a mano: es la escala del coach. Si no se puede guardar, lo dice y no se cierra.
- Editar la intensidad guarda también su tipo con la escala del coach (`applySetCorrection`).
- El historial (cliente y coach) escribe los pesos en la unidad de quien lo lee, y las abreviaturas de lado ("D/I" o "R/L") salen del idioma (`useSetFormat`, `SetFormat` en `workout-format.ts`).
- En la ficha del cliente, si fallan los datos de salud, solo ese bloque enseña el error: los entrenos se siguen viendo. `ClientWorkoutsTab` se divide en `ClientHealthSummary`, `CoachWorkoutCard`, `CoachExerciseDetail`, `CoachPerformanceArrow` y `MissedDayCard`.
- Las etiquetas "Pendiente de subir" y "Faltado" usan `primary-readable` en vez de `accent`, que no tiene una variante legible sobre fondo claro.
- Notas con permiso de salud: el campo se suelta con `event.currentTarget` en vez de `document.activeElement as HTMLElement`.
- Se borra la clave sin uso `workouts.coachTab.setsDoneProgress`.

## Decisiones

### D-fix-ux-historial-1 · Las series se formatean en la unidad del lector
- **Decisión:** `formatSetExcel`, `formatExerciseSetsExcel` y `formatWarmupSets` reciben un `SetFormat` obligatorio (unidad y abreviaturas). No hay valor por defecto.
- **Por qué:** con un valor por defecto en kg y en español, cualquier pantalla nueva volvería a enseñar kg a quien usa lb.

### D-fix-ux-historial-2 · Si falla la cola de subida, se deshace el cambio optimista
- **Decisión:** `useCorrectWorkout` invalida el historial en `onError`, y el diálogo espera a `mutateAsync`.
- **Por qué:** antes la lista marcaba "Editado" aunque la corrección no hubiera entrado en la cola.

## Lo que debe saber el siguiente

- El campo numérico guarda el texto tal cual mientras se escribe ("80," o "80.") y solo avisa del cambio cuando el número es válido; si es inválido, se queda el último valor válido.
- `formatDuration` sigue escribiendo "h"/"min": son símbolos que valen en los dos idiomas.
- El icono de cerrar viene de `lucide-react` directamente, porque `core/ui/icon-registry.ts` no tiene "x" y es zona protegida.

## Deuda

- `ClientWorkoutsPage.tsx` tiene 264 líneas: separar la tarjeta de un entreno, como en el coach.
- El paso de cm a pulgadas de `ClientHealthSummary` repite el 2.54; mejor un `formatLength` en `core/lib/units`.
