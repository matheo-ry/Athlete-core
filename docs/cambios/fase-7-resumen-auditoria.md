# Fase 7 — Cuatro arreglos del Resumen (auditoría)

- **Fecha:** 2026-12-21
- **Rama:** `fix/resumen-auditoria`

## Qué cambió

Cuatro fallos del módulo `insights` que encontró una auditoría, cada uno con un test que falla sin el arreglo:

4. **Primer ejercicio no es récord** (`model/summary-records.ts`): la primera vez que se hace un ejercicio no hay con qué compararlo, así que no da récord (misma regla que `countRecords` en `workouts/model/workout-activity.ts`). Se corrigen los tests que lo daban por bueno (peso corporal y carga normal ahora tienen un entreno anterior).
5. **Récords y notas, solo con entrenos cerrados** (`model/client-summary.ts`): igual que la racha y el cumplimiento (`closed_at !== null`). Un entreno abierto ni da récord ni sirve de base ni aporta notas.
6. **"Reintentar" pide también los ejercicios** (`api/useClientSummary.ts`): `useExerciseOptions` expone `refetch` (cambio aditivo en `exercises`) y el reintento de la sección de entrenos lo llama junto a los entrenos.
7. **Clave de React única** (`coach/NotesSection.tsx`): la clave de una nota del día lleva el `exerciseId`; dos notas con el mismo texto en un entreno ya no la repiten.

## Decisiones

### D-resumen-auditoria-1 · "Primera vez" se decide al empezar cada entreno
- **Decisión:** un ejercicio tiene historial si algún entreno cerrado anterior dejó series hechas (sin calentamientos). Dentro de un mismo entreno no se compara una serie con la anterior del propio entreno para decidir si es "la primera vez".
- **Por qué:** es la regla de `countRecords` (se compara contra entrenos anteriores).

### D-resumen-auditoria-2 · `useWorkoutAlerts` no se toca
- Lo lleva el carril A (pedido de ARQUITECTO).

## Deuda

- Ninguna nueva.
