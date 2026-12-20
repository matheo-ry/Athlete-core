# Fase 7 · PR 7.2 — Objetivo semanal, cumplimiento y huecos

- **Fecha:** 2026-12-21
- **Rama:** `feat/objetivo-semanal`
- **Decisiones de partida:** D-130, D-125, D-fase7-6, D-fase7-7 y D-fase7-8 (`docs/cambios/fase-7-diseno.md`).

## Qué cambió

Lógica pura nueva en `src/modules/programs/model/training-target.ts` (con su test), exportada por `programs`:

- `weeklyTarget(program, lunes, opciones?)`: entrenos que pide la rutina esa semana ISO, `round(días de entreno × 7 ÷ días del ciclo)` entre 1 y 7, o `null`.
- `compliance(fechas, program, hoy, semanas = 4, opciones?)`: cumplimiento de las últimas semanas completas con objetivo (`{ done, target, percent, weeks }`), o `null`.
- `trainingGaps(fechas, hoy)`: huecos en días entre días de entreno distintos; el último es el de hoy desde el último entreno.
- `mondayOf(fecha)`: el lunes de la semana ISO.

Todo usa las fechas de calendario "AAAA-MM-DD" que ya usa el módulo (sin horas, sin desfase por zona) y `calendarPosition` / `listPosition`, sin duplicarlas. No hay pantallas, avisos ni cambios en la racha.

## Decisiones

### D-7.2-1 · `trainingDaysPerBlock` opcional
- **Decisión:** `weeklyTarget` y `compliance` aceptan `options.trainingDaysPerBlock` (días de entreno de cada bloque) cuando el bloque no trae `trainingDaysCount`.
- **Por qué:** el cargador de rutinas del cliente (`parseClientPrograms`) **no rellena hoy `trainingDaysCount`**: los días de entreno salen del documento de la rutina (días `kind === 'training'`), como hace `clientBlock`. Sin esto, con datos reales el objetivo sería siempre `null`. Con el campo del bloque o con esta opción, la función vale; el 7.3/7.4/7.6 deben pasar `trainingDaysPerBlock` (o rellenar el campo al cargar).
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6/7.

### D-7.2-2 · Rutina "terminada"
- **Decisión:** una semana posterior a `endedAt` (terminada por el coach o sustituida) no tiene objetivo. Una rutina cuyo último bloque agota sus vueltas **sigue pidiendo** lo mismo, porque se repite (D-075).
- **Por qué:** es lo que hace `calendarPosition` (`isRepeating`); contar de otra forma daría un objetivo distinto al que ve el cliente.

### D-7.2-3 · Primera semana parcial
- **Decisión:** la semana en que empieza la rutina a mitad (p. ej. un miércoles) no cuenta; la primera con objetivo es la siguiente.
- **Por qué:** el objetivo se mide "el lunes de esa semana" (D-fase7-6) y ese lunes es anterior al inicio.

### D-7.2-4 · "Faltado" no suma
- **Decisión:** `compliance` solo cuenta fechas de entreno; un día "Faltado" no lo es. Los días faltados sí se pasan al cálculo del bloque en curso (regla `shift`).

## Lo que debe saber el siguiente

- Para el 7.3/7.4/7.6: pasar `trainingDaysPerBlock` sacado del documento (ver D-7.2-1), o rellenar `trainingDaysCount` en `parseClientPrograms`/`useClientPrograms`.
- `compliance` toma "las N últimas semanas naturales" y descarta las sin objetivo, por lo que en una rutina nueva salen menos de N semanas.

## Deuda

- Rellenar `trainingDaysCount` al cargar las rutinas del cliente (ahora solo lo usan los tests).
