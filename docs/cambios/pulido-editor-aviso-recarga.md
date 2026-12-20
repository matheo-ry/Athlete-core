# Pulido — aviso si falla la recarga de la rutina en el editor

- **Fecha:** 2026-12-20
- **PR:** rama `fix/editor-aviso-recarga`
- **Encargo:** seguimiento de D-pulido-error-2.

## Qué cambió

En `ProgramEditorPage`, con la rutina ya cargada, un refetch fallido (`isError` con datos) enseña encima del editor un aviso pequeño — "No se pudo actualizar la rutina" — con el botón "Reintentar", sin desmontar el editor. Antes quedaba mudo: tras guardar bien pero fallar la recarga se veía solo "Cambios sin guardar", y si fallaba "Volver a cargar" del aviso de conflicto no pasaba nada visible.

Texto nuevo: `programs.editor.refreshError` (en y es).

## Tests (`ProgramEditorPage.test.tsx`)

- (A) Guardado correcto pero la recarga falla: aviso visible, editor montado y "Reintentar" lo quita.
- (B) "Reload" del aviso de conflicto falla: aviso visible.
- Ambos fallan sin el aviso. `refetch-errors.test.tsx` se ajusta: en el editor, con datos y refetch fallido, se espera el aviso.

## Decisiones

### D-pulido-editor-1 · Aviso, no pantalla de error
- **Decisión:** el aviso va encima del editor y no lo sustituye.
- **Por qué:** el coach puede tener cambios sin guardar; esconder el editor los perdería de vista.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los tests simulan el fallo de red con el api de pruebas; no cubren qué pasa con el borrador local al reintentar con éxito (no se ha cambiado).
