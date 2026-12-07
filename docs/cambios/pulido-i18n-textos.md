# Pulido de textos (i18n): bloque 1

- **Fecha:** 2026-12-07 · **Rama:** `fix/i18n-textos`

## Qué cambió

- **Ítems 1, 2 y 15:** «Día N» ya no está escrito en español en `workouts-api.ts` ni en `CoachActivityCard`. La API devuelve `dayName: null` y el nuevo `cycleDays` (el nombre del día de la semana solo vale con ciclo de 7 días); la pantalla lo traduce con `workouts.coachTab.day`. Test: un ciclo de 10 días sale «Day 3» en inglés.
- **Ítem 3:** «Set-up» → «Ajuste» en `es.json` de workouts (`coachTab.setup` y `exercise.setup`).
- **Ítems 4, 5 y 7:** plurales `_one` / `_other` en `workouts.coachTab.setsDone`, `progress.motivation.levelWorkouts` y `programs.list.cycle` (en y es). Test en `src/modules/workouts/i18n/plurales.test.ts`.

## Pendiente de este bloque

- **Ítem 0** («Sin rutina» en `exercise-history.ts`): que el modelo devuelva `null` y `ProgressView` lo traduzca (hay que tocar `programName` y sus consumidores).
- **Ítem 8** (prefijos `R:`/`D:` y `L:`/`I:` en `formatSetText`): pasarlos como argumentos traducidos, como ya se hace con `dayLabel`.
- **Ítem 6** es de `core/` (zona protegida): deuda anotada.
- El selector de nombre de día de la semana está duplicado entre `CoachActivityCard` y `programs/model/cycle-editor.ts` (ítem 15): sin unificar, para no cruzar módulos.
