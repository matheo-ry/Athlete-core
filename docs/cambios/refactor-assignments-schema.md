# Refactor — separar esquema y lectura de `assignments.ts`

- **Fecha:** 2026-12-20
- **PR:** rama `refactor/assignments-schema`
- **Encargo:** bloque de estructura, punto 23. Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`src/modules/programs/model/assignments.ts` (324 líneas) se parte en dos:

| Archivo | Qué contiene |
|---|---|
| `assignment-schema.ts` | Los tipos de la rutina del cliente (`ClientProgram`, `ProgramMode`…), el esquema Zod de la base de datos, el esquema de lo guardado en el móvil y `parseClientPrograms`. |
| `assignments.ts` | La lógica: `routinesByClient`, `assignmentWarnings` y `routineProgress`. |

`assignments.ts` vuelve a exportar lo que movió, así que **ningún import del resto del código cambia**.

## Decisiones

### D-refactor-asignaciones-1 · Reexportar en vez de tocar los imports
- **Decisión:** `assignments.ts` reexporta tipos y funciones del esquema.
- **Por qué:** el PR se queda en el reparto; cambiar 20 importadores sería ruido y riesgo de choque con otros PR.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Cuando convenga, apuntar los importadores a `assignment-schema` y quitar la reexportación.
