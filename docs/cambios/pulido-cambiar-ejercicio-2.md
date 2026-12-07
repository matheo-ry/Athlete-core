# Pulido — retoques del cambio de ejercicio y del logger (tras los PR 172 y 175)

- **Fecha:** 2026-12-07
- **PR:** rama `fix/pulido-cliente-1`
- **Encargo:** menores de la revisión de ARQUITECTO a los PR 172 y 175.

## Qué cambió

- Confirmación de «Cambiar ejercicio»: nombra el ejercicio actual y el elegido (`replaceConfirm` con `{{from}}` y `{{to}}`, en/es), enfoca «Mantener este ejercicio» al aparecer y Escape cancela. Tests en `ReplaceExercise.test.tsx` y de cableado en `ExerciseScreen.test.tsx`.
- `SignOutButton` y `HealthDataSection`: primero se avisa al usuario (`setHasFailed` / `setFailure`) y después se llama al logger, para que un fallo del registro no se coma el aviso.

## Decisiones

### D-pulido-ejercicio-2 · Foco por contenedor
- **Decisión:** el foco se pone buscando `button[data-keep]` en el contenedor, no con `ref` en `Button`.
- **Por qué:** `Button` (core/ui, zona protegida) no admite `ref` en sus tipos.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- `scrubText` (`core/lib/error-reporting`) no se exporta desde `core/lib`: no se usa para el `message` del error. Sentry ya limpia emails y tokens de todos los textos (`scrubEvent`), pero exportarlo permitiría limpiar antes del registro. Requiere tocar `src/core/lib/index.ts`.

## Segunda ronda (revisión del PR 180)

- `ReplaceExercise`: el foco y el Escape son dos efectos con `[isConfirming]`; `onClose` va en una ref, así un re-render con otra flecha no devuelve el foco a «Mantener». Test: re-render con otro `onClose` (falla sin el arreglo).
- Al cerrar el buscador el foco vuelve al botón «Cambiar ejercicio» (`data-replace-trigger` en `ExerciseActions`; efecto en `ExerciseScreen`). Test en `ExerciseScreen.test.tsx`.
- `SignOutButton` y `HealthDataSection`: tests donde `logger.error` lanza y el aviso sale igualmente. Para que un logger roto no acabe en un rechazo sin capturar, la cadena termina en un `.catch(() => undefined)` comentado: no hay dónde más dejar constancia (D-pulido-ejercicio-3, decidida por Claude por delegación).
