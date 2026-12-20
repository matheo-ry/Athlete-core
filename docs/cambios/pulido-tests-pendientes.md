# Pulido — nombre de hoja traducido y tests pendientes

- **Fecha:** 2026-12-07
- **Rama:** `test/huecos-2`

## Qué cambió

- **Ítem 36:** `sanitizeSheetName` y `deduplicateSheetNames` reciben el texto de respaldo (`translations.routine`) en vez de usar «Rutina» fijo (regla de oro 7). `buildRoutineSheets` lo pasa. Test en es y en con un nombre vacío o en blanco.
- **Ítem 43:** `parseExercise` con una fila inválida (uuid mal formado, medida desconocida, `null`).
- **Ítem 39:** tests directos de `weekdayIndex` (lunes = 0, domingo = 6, antes de 1970) y `formatWeekdayName` (es, en, fecha vacía).
- Cada test falla con su mutante (texto fijo, `+ 4` en el día de la semana, `parse` sustituido por un `as`).

## Decisiones

- **D-pulido-tests-pendientes-1:** el respaldo del nombre de hoja es un parámetro obligatorio, no opcional, para que nadie vuelva a olvidarlo.

## Lo que debe saber el siguiente

Las firmas de `sanitizeSheetName` y `deduplicateSheetNames` cambiaron (solo las usa `progress/model`).

## Deuda

Sigue en `core/` (protegido) el ítem 6 y `HealthConsentPromptProvider`.
