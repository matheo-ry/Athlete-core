# Refactor — trocear `calendar.ts`

- **Fecha:** 2026-12-20
- **PR:** #204 (rama `refactor/trocear-calendar`)

## Qué cambió

`src/modules/programs/model/calendar.ts` (534 líneas) se reparte en seis archivos de menos de 145 líneas. Solo se mueve código. `calendar.ts` queda como barril y sus importadores no cambian.

| Archivo | Qué lleva |
|---|---|
| `calendar-types.ts` | Tipos: `CalendarBlock`, `MissedDayRule(History)`, `MissedDayRecord`, `CalendarOptions`, `ScheduledBlock`, `CalendarPosition`. |
| `calendar-dates.ts` | Fechas "AAAA-MM-DD": `addDays`, `daysBetween`, `localToday`, `weekdayIndex`, `formatWeekdayName` (y `WEEK`, interno). |
| `calendar-rules.ts` | Reglas del día saltado: `activeMissedDayRule`, `doesMissedDayShift` (interno) y `listPosition` (modo lista). |
| `calendar-schedule.ts` | `scheduleBlocks`, `programEndsOn`, `scheduledDateForDay`. |
| `calendar-position.ts` | `calendarPosition`. |
| `calendar-missed-days.ts` | `MissedDayToSync`, `calculateMissedDaysToSync`. |

`WEEK` y `doesMissedDayShift` se exportan entre piezas, pero el barril no los reexporta: la API pública de `calendar.ts` es la misma.

Tests (505 líneas) repartidos sin tocar ningún `it` (siguen 32): `calendar-dates.test.ts`, `calendar.test.ts` (calendario y posición), `calendar-rules.test.ts` y `calendar-list.test.ts`; datos compartidos en `calendar-test-data.ts`.

## Decisiones

### D-trocear-calendar-1 · Barril con reexportación explícita
- **Decisión:** `calendar.ts` reexporta; para `dates` y `rules`, solo los nombres que ya eran públicos.
- **Por qué:** unos 20 archivos lo importan (algunos del carril B); así no cambia ni la API ni ningún import.

## Lo que debe saber el siguiente

Orden de dependencias entre piezas: `types` ← `dates` ← `rules` ← `schedule` ← `position` ← `missed-days`.

## Deuda

Ninguna.
