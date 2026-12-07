# Pulido — estado de error en consultas secundarias

- **Fecha:** 2026-12-07
- **PR:** rama `fix/estado-error-secundarias`
- **Encargo:** lote de pulido, grupo producto (e).

## Qué cambió

- `AssignToClient`: si no cargan las plantillas, sale el estado de error con «Reintentar» (antes: ventana vacía, sin explicación ni el aviso de «no tienes plantillas»).
- `CurrentProgramDays`: si no cargan los días del bloque, sale el estado de error con «Reintentar» (antes: no salía nada).
- Tests en `ClientProgramTab.test.tsx` (los dos casos, con reintento).

## Decisiones

### D-pulido-error-1 · Mismo `ErrorState` que el resto de pantallas
- **Decisión:** `ErrorState` de `core/ui` con `onRetry`, sin textos nuevos.
- **Por qué:** igual que `AssignedList` y `CurrentProgramView`; el detalle técnico ya lo registra la capa de datos.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- No se ha buscado otra consulta secundaria con el mismo hueco fuera de las dos nombradas en el encargo.
