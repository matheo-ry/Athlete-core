# Auditoría de flujos: empezar un entreno sin saber cómo se mide (punto 4)

- **Fecha:** 2026-12-21
- **Rama:** `fix/empezar-sin-info-ejercicio`

## Qué cambió

Si `useStartWorkout` no encontraba un ejercicio en la lista (sin conexión, o ejercicio nuevo), lo montaba como `weight_reps` y no unilateral; un ejercicio por tiempo o unilateral salía mal y el servidor rechazaba el entreno entero. Ahora:

- La **copia sin conexión** (`OfflineSnapshot`) guarda `exercises` (`exerciseId`, `measurement`, `isUnilateral`) de los ejercicios de la rutina, leídos con `loadExerciseMeasures` (nuevo, en `exercises`, comparte caché con la lista). El campo es `default([])`: las copias anteriores siguen siendo válidas.
- `useExerciseInfo` usa la lista y, si no ha llegado, la copia; ya no espera a la lista si hay copia (sin conexión no llegaba nunca).
- `start` intenta traer los ejercicios que falten (con red) y, si aún falta alguno del día, **no empieza**: lanza `MissingExerciseInfoError`; `useStartDay` enseña `workouts.today.startMissingInfo` ("Conéctate a internet e inténtalo otra vez", en/es), distinto del error genérico.

Tests: `useStartWorkout.test.tsx` (sin info no empieza, con la copia sale por tiempo/unilateral, con red lo trae) y compatibilidad de la copia antigua. Mutantes verificados.

## Decisiones

### D-aud-info-1 · Fallar antes que montar mal
- Un entreno mal montado se pierde entero en el servidor; mejor pedir conexión un momento.

### D-aud-info-2 · `takeOver` conserva el valor por defecto
- `OtherDeviceNotice` sigue usando `exerciseInfo` con el valor por defecto (reconstruye un entreno ya empezado en otro móvil); no se toca aquí.

## Deuda

- Si el coach cambia un ejercicio de la rutina tras guardar la copia, se actualiza en el siguiente refresco (al abrir/volver con conexión).

## Revisión del PR: sin red y doble toque

- Sin red, la consulta de TanStack se quedaba en pausa (ni fallaba ni respondía): el botón no hacía nada y cada toque dejaba otra llamada colgada. Ahora `start` no intenta traer nada si `onlineManager.isOnline()` es falso (lanza `MissingExerciseInfoError` y sale el aviso, que explica que hace falta conexión una vez), y con red la petición tiene un límite de 8 s.
- Un solo "empezar" a la vez (guard con `useRef` y `isPending` del hook): un segundo toque devuelve `null` y no monta otro entreno.
- Tests: sin red con la consulta de verdad sin responder, y doble toque → un solo entreno.
