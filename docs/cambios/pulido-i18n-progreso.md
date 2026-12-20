# Pulido de textos (i18n): ítems 0 y 8 (historial de progreso)

- **Fecha:** 2026-12-07 · **Rama:** `fix/i18n-progreso`

## Qué cambió

- **Ítem 0:** «Sin rutina» ya no está escrito en `exercise-history.ts`. `groupWorkoutsByProgram` recibe los textos traducidos (`HistoryLabels`: `dayLabel`, `sides` y `noRoutine`) y `useClientProgress` los saca de `progress.history.noRoutine`.
- **Ítem 8:** los prefijos de lado («D: / I: », «R: / L: ») salen de `progress.history.sideRight` y `sideLeft`; `formatSetText` recibe `SideLabels` en lugar del idioma, así que un tercer idioma no cae en la rama española.
- Tests: `exercise-history.test.ts` (prefijos en es y en, y entreno sin rutina con el texto traducido).
- Corrección del PR anterior: `docs/cambios/pulido-i18n-textos.md` citaba `plurales.test.ts`; los archivos son tres `plurals.test.ts` (workouts, progress, programs).

## Deuda

- Ítem 6 (`core/`, protegido): sigue anotado.
