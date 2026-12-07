# Tests con fecha fija y «hoy» en UTC

- **Fecha:** 2026-12-07 · **Rama:** `fix/tests-fechas`

## (1) Tests que caducan con el reloj real

Se ejecutó toda la suite con `Date` adelantado (hook temporal en local, no commiteado) a 2026-12-13 23:30, 2026-12-20, 2027-02-01 y 2027-07-15. Solo falla `ClientWorkoutsPage.test` (5 tests), y es un falso positivo del método: calcula `yesterdayStart` al cargar el módulo, antes del reloj falso. Con el reloj real pasan. No hay más tests que caduquen (MotivationUI ya lo arregló el PR 181). No se cambia ningún test por esto.

## (2) «Hoy» con `toISOString()` fuera de `motivation.ts`

Arreglados (bug claro en zonas al oeste de UTC, con test que falla sin el arreglo):

- `buildExcelFileName` (nombre del Excel): usaba el día UTC; a las 21:30 en Nueva York salía el día siguiente. Ahora `localDateString()`.
- `getPeriodCutoffDate` sin fecha de referencia: la ventana de 4 semanas o 90 días partía del día UTC. Ahora del día local.
- `daysAgo` (avisos de entrenos, `useWorkoutAlerts`): `new Date('YYYY-MM-DD')` es medianoche UTC y se leía en hora local, así que en América restaba un día de más. Ahora aritmética UTC sobre la fecha de calendario. Se exporta para poder probarla.

No son bug (aritmética de fechas de calendario, sin «hoy»): `calendar.ts` `fromDayNumber`, y `motivation.ts` `getMondayOfIsoWeek` y `addDaysToDateStr`.

## Deuda

- Los tests de zona usan `process.env.TZ` en el propio test (restaurado al terminar); `setup.ts` fija Europe/Madrid para el resto.
