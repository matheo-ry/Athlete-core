# Fase 7 · PR 7.6 — La racha cuenta con el objetivo de la rutina

- **Fecha:** 2026-12-21
- **Rama:** `fix/racha-objetivo-rutina`
- **Decisiones de partida:** D-130 y D-fase7-6.

## Qué cambió

Arreglo de un fallo: ninguna pantalla pasaba `targetDaysPerWeek` a `calculateMotivation`, así que la racha pedía **siempre 4 entrenos por semana**, aunque la rutina fuera de 3 días (D-130 dice que pide los días de entreno de la rutina).

- `progress/api/weekly-target-api.ts` (`fetchWeeklyTarget`) y `useWeeklyTarget.ts`: leen la rutina vigente del cliente y calculan el objetivo de esta semana con `weeklyTarget` de `programs` (7.2), sacando los días de entreno del documento de la rutina (`trainingDaysPerBlock`, como pidió ARQUITECTO).
- `StreakCard` lo usa directamente; `ProgressView` lo pasa a `AchievementsSection` y `ShareCardsSection`. Las tres cuentan igual (criterio 3).
- `programs`: `loadCurrentClientProgram` acepta un `clientId` opcional (sin él, como antes).
- Tests: `StreakTarget.test.tsx` (3 entrenos con objetivo 3 completan la semana; sin rutina o con error, sigue pidiendo 4) y `weekly-target-api.test.ts`. Probado con mutante: sin pasar el objetivo o contando mal los días, fallan. Los tests de motivación que ya había pasan sin cambiar sus datos.

## Decisiones

### D-7.6-1 · Objetivo de la semana en curso para toda la racha
- **Decisión:** `calculateStreakAndTracker` recibe un único objetivo, el de la semana en curso, y lo aplica a todas las semanas del historial.
- **Por qué:** es lo que ya hacía el modelo con el 4 fijo; calcular el objetivo semana a semana cambiaría el modelo y sus tests. Cambiar de rutina puede mover la racha pasada.

### D-7.6-2 · Sin rutina o con fallo, el valor de siempre (4)
- **Decisión:** si no hay rutina en curso, el bloque no tiene días de entreno o la lectura falla, `targetDaysPerWeek` queda `undefined` y la racha pide 4. Un fallo aquí nunca esconde la racha.
- **Por qué:** es el criterio 2 del prompt; lo anotado en el código explica el porqué.

### D-7.6-3 · El coach ve la racha con la rutina de ese cliente
- **Decisión:** `loadCurrentClientProgram(…, clientId)` toma la vigente de ese cliente. Sin `clientId` toma la primera, que para un cliente es la suya (RLS).
- **Por qué:** `ProgressView` también la usa el coach (logros del cliente): sin esto habría tomado la rutina de otro cliente.

## Deuda

- Falta un test directo de `loadCurrentClientProgram` con `clientId` (hoy se prueba que se le llama con él).
- Mientras carga el objetivo, `StreakCard` y `AchievementsSection` muestran primero la racha con el valor provisional (4); no esperan. La tarjeta para compartir de la racha sí queda deshabilitada hasta tenerlo (corregido en el PR 7.4).
