# Pulido — el error de carga solo sale sin datos (resto de pantallas)

- **Fecha:** 2026-12-20
- **PR:** rama `fix/error-solo-sin-datos-2`
- **Encargo:** completar D-pulido-error-1 ("todas las pantallas"), tras `pulido-error-solo-sin-datos.md`.

## Qué cambió

Seis pantallas enseñaban el error (o escondían el contenido) en cuanto un refetch fallaba, aunque ya hubiera datos: `ClientProgramPage`, `ProgramEditorPage`, `TemplateListPage`, `AssignForm`, `AssignedList` y `CoachAlertsCard`. Ahora el error solo sale con `isError && data === undefined`. Como un refetch fallido deja `isSuccess` en falso con los datos puestos, el contenido pasa a decidirse con `data !== undefined` en vez de `isSuccess`.

## Tests

- `coach/refetch-errors.test.tsx` (5 pantallas del coach) y `client/ClientProgramPage.test.tsx`: con datos y un refetch fallido se sigue viendo el contenido y no sale "Reintentar"; sin datos sale el error. Sin el arreglo fallan los 6 casos "con datos".

## Decisiones

### D-pulido-error-2 · `data !== undefined` decide qué se enseña
- **Decisión:** el contenido se pinta si hay datos, sin mirar `isSuccess`.
- **Por qué:** es lo que mantiene visible lo ya cargado cuando un refetch falla.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los tests simulan las consultas (no hacen un refetch real) y dejan de lado las piezas de dentro.
