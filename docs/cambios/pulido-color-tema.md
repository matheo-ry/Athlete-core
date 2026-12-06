# Pulido — colores fijos `amber-500` → color de tema

- **Fecha:** 2026-12-07
- **PR:** rama `fix/color-amber`
- **Encargo:** lote de pulido, grupo producto (d).

## Qué cambió

- `StreakCard`, `SetEditor` (aviso de descanso) y `WorkoutSummary` usaban `text-amber-500` / `bg-amber-500/15`, un hex fijo que ignoraba la marca del coach y podía leerse mal sobre fondos claros.
- Ahora usan `text-primary-readable` y `bg-primary-soft`. `--brand-primary-readable` ya se calcula con contraste garantizado sobre los dos fondos de la app (`brandToCssVars`).
- Test nuevo `src/core/lib/theme-colors.test.ts`: falla si algún componente vuelve a fijar un color de la paleta de Tailwind.

## Decisiones

### D-pulido-color-1 · Color principal legible, no acento
- **Decisión:** se usa `primary-readable` y no `accent`.
- **Por qué:** el acento no tiene variante con contraste garantizado como texto; añadirla exigía tocar `src/core/branding` (zona protegida) y no lo pedía la tarea.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Si se quiere el acento como texto, crear `--brand-accent-readable` en `brandToCssVars` (PR que lo pida expresamente).
