# Cambiar de ejercicio ya no borra lo apuntado sin avisar

- **Fecha:** 2026-12-07
- **PR:** rama `fix/cambiar-ejercicio-confirmar`

## Qué cambió

«Cambiar ejercicio» (D-122) rehacía las series de cero si el ejercicio nuevo se mide o se apunta de otra forma (por ejemplo, pasa a unilateral), **sin preguntar**. Ahora, si ya hay algo apuntado y la forma cambia, sale una confirmación («Cambiar y borrar» / «Mantener este ejercicio»). Si no se pierde nada, cambia directamente como antes.

- `replaceLosesEntries` (`model/exercise-actions.ts`): la regla, pura, con test.
- `client/ReplaceExercise.tsx`: el buscador y la confirmación, sacados de `ExerciseScreen.tsx` (que baja de tamaño). Con test.
- Textos `replaceConfirm`, `replaceYes` y `replaceCancel` en en/es.

## Decisiones

### D-pulido-ejercicio-1 · «Algo apuntado» = una serie hecha o con hora de registro
- **Decisión:** se pregunta si alguna serie (de trabajo o de calentamiento) está hecha o tiene `recordedAt`. Un ejercicio solo prescrito, sin tocar, cambia sin preguntar.
- **Por qué:** es lo que el modelo ya entiende como «apuntado» (`recordedAt` vacío = no se ha tocado, no se sube).

## Lo que debe saber el siguiente

- No cambia la regla de datos: al cambiar de forma las series siguen empezando de cero (D-122); solo se avisa antes.

## Deuda

Ninguna.
