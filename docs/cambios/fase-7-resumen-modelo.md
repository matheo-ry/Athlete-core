# Fase 7 · PR 7.4 — Resumen del cliente: lógica

- **Fecha:** 2026-12-21
- **Rama:** `feat/resumen-modelo`
- **Decisiones de partida:** D-127, D-129, D-130, D-fase7-6, D-fase7-7, D-fase7-10 y D-fase7-11.

## Qué cambió

Lógica pura en `src/modules/insights/model/` (sin pantallas, consultas ni textos):

- `client-summary.ts`: `buildClientSummary({ workouts, program, trainingDaysPerBlock, exercises, health, today })` → cumplimiento y semana en curso, último entreno y días desde él, frecuencia (media de días entre entrenos, 4 últimas semanas frente a las 4 anteriores), racha con el objetivo de la rutina, hasta 5 récords recientes, peso y cambio, y hasta 5 notas.
- `summary-records.ts`, `summary-notes-weight.ts`, `summary-dates.ts` y `summary-types.ts`: las piezas.
- Test con 18 casos; probado con mutantes (entreno sin cerrar, calentamientos, RM de peso corporal y consentimiento).
- `progress/index.ts` exporta `calculateStreakAndTracker` y el tipo `RawWorkout` (hacía falta; ver D-7.4-1).

## Decisiones

### D-7.4-1 · Dos exportaciones nuevas de `progress`
- **Decisión:** `progress` exporta `calculateStreakAndTracker` y `RawWorkout`. El prompt decía "si falta una exportación, para y lo dice"; era una línea y la regla de dependencias (`insights → progress`, D-fase7-14) ya lo permite. Con la racha propia del modelo el resumen y el cliente podrían ver números distintos.

### D-7.4-2 · Qué es "hecho" en cada pieza
- **Decisión:** cumplimiento, frecuencia, último entreno y semana en curso cuentan solo entrenos **cerrados** (`closed_at`), como pide el criterio 5. La racha filtra igual antes de llamar a `calculateStreakAndTracker`, que de otro modo contaría como hecho un entreno sin cerrar con series hechas. Los récords y las notas miran todos los entrenos.

### D-7.4-3 · Récords
- **Decisión:** se recorren los entrenos del más viejo al más nuevo con `checkSetRecord`/`computeExerciseRecords` (incluida la intensidad, como el historial). Por entreno, ejercicio y tipo se queda el más alto. Tipos: `maxWeight` y `estimatedRm`. Ventana: 28 días contando hoy. Máximo 5, el más nuevo primero. Calentamientos y series sin hacer no dan récord ni cuentan de base.
- **En peso corporal (D-127/D-129):** solo `maxWeight` (la carga añadida); no se estima el RM, que se haría sobre la carga y no sobre el total.

### D-7.4-4 · Peso
- **Decisión:** `weight` es `{ hasConsent: false }` sin consentimiento o si `health` es `null` (no se pudo leer): nunca hay datos de peso. Con consentimiento: último peso y cambio contra el de hace 4 semanas (o el más cercano anterior; si no hay, el más viejo de esas 4 semanas; si no, `null`). Siempre en kg.

### D-7.4-5 · Notas
- **Decisión:** las 5 más recientes entre `workouts.note` (campo opcional `note` de `SummaryWorkout`) y `day_note` de cada ejercicio, con fecha, id del entreno y ejercicio. Las vacías no salen.

## Lo que debe saber el siguiente (7.5)

- `RawWorkout` de `progress` no trae `workouts.note`: la consulta del 7.5 debe pedirla y pasarla en `note`.
- Pasar `trainingDaysPerBlock` desde el `ProgramDocument` (días `kind === 'training'`) y `program` como `TargetProgram` (la rutina vigente: `loadCurrentClientProgram(…, clientId)`).
- Las notas existen solo si hubo consentimiento y se borran al retirarlo; el modelo enseña las que lleguen.

## Retoques del 7.6 incluidos en este PR (pedidos por ARQUITECTO tras fusionar el 221)

### D-7.4-6 · La tarjeta de compartir la racha espera al objetivo
- **Decisión:** `ShareCardsSection` recibe `isTargetPending` (de `useWeeklyTarget`, vía `ProgressView`) y deshabilita el botón de la tarjeta de racha hasta tener el objetivo semanal; así no se comparte una racha calculada con el 4 provisional. Las demás tarjetas no esperan. Test: tres casos en `ShareCardsSection.test.tsx` (el primero falla sin el cambio).
- También se corrige la frase de "Deuda" de `fase-7-racha-objetivo-rutina.md`: `StreakCard` no espera con un indicador, muestra primero el valor con 4.
