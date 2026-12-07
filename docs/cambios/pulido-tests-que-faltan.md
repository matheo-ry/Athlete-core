# Tests que faltaban (bloque 3)

- **Fecha:** 2026-12-07 · **Rama:** `test/huecos`

## Qué cambió

- **Huecos del PR 193:** `sendSetup` en el camino `retry` registra solo `{ reason }` (el texto del set-up nunca llega al logger); `useExportWorkoutsExcel` con tenant y cliente: si fallan los datos de salud, avisa con solo `{ message }` y exporta igualmente.
- **34:** `excel-format.test.ts`: RPE→RIR (8→2, 10→0, 11→0), RIR sin valor, tipo desconocido con valor, fallo y `0X0`.
- **35:** `buildExcelFileName` con un nombre sin letras latinas daba `entrenos--fecha.xlsx`; ahora no sobra el guion. Con test.
- **37:** `countWorkoutMiniAchievements`: sin snapshot, dos mejoras, ejercicio saltado, serie no hecha, calentamiento y serie sin equivalente anterior.
- **40:** `BodyPage.test`: la aserción vacía `expect(container).toBeTruthy()` es ahora «el campo de peso sigue visible».
- **41:** `program-clipboard.test.ts`: nada copiado, JSON roto, tipo desconocido, almacenamiento que lanza al leer y al escribir, y aislamiento por usuario.
- **43:** `programExerciseIds`: sin rutina vigente, varios bloques y días sin repetir ejercicios, y días de descanso.
- **38:** se borran `effectiveWorkoutSets` y `warmupWorkoutSets` (nadie las usaba) y se añade `workout-types.test.ts` para el esquema de la serie (uuid mal formado, `set_number` 0, lado desconocido).
- **39:** se borra `countShiftDays` (nadie la usaba; comprobado con grep en `src/`).

## Pendiente

- **36:** `sanitizeSheetName` usa el texto fijo «Rutina» como nombre de hoja de respaldo (regla de oro 7). Hay que pasar el nombre traducido por `sanitizeSheetName` y `deduplicateSheetNames` y probar la rama de nombre vacío en es y en. No se ha hecho aquí.
- Round-trip del portapapeles de `exercise`, `day` y `block` con documentos válidos (cubierto de forma indirecta en `copy.test.ts`).
- `weekdayIndex` y `formatWeekdayName` sin test directo (ítem 39).
- `parseExercise` con una fila inválida (ítem 43).
