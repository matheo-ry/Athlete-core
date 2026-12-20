# Pulido — el error de carga solo sale si no hay datos

- **Fecha:** 2026-12-20
- **PR:** rama `fix/error-solo-sin-datos`
- **Encargo:** deuda del lote de pulido.

## Qué cambió

`CurrentProgramView` (rutina vigente del cliente) y `ClientProgramTab` (pestaña "Rutina" de la ficha del coach) enseñaban el error de carga en cuanto un refetch fallaba, aunque ya hubiera datos en pantalla. Ahora usan el mismo patrón que `CurrentProgramDays` y `AssignToClient`: `isError && data === undefined`. Un refetch fallido con datos cargados no esconde lo que se está viendo.

## Tests

- `CurrentProgramView.test.tsx` y `ClientProgramTab.errors.test.tsx` (nuevos): con datos y `isError` se sigue viendo el contenido y no sale "Reintentar"; sin datos sale el error con reintento. El primero falla sin el arreglo.

## Decisiones

### D-pulido-error-1 · Mismo patrón en todas las pantallas con consulta
- **Decisión:** el error a pantalla completa solo sale cuando no hay datos que enseñar.
- **Por qué:** en el móvil un fallo de red puntual no debe borrar la vista del cliente.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los tests mockean la consulta (como `CurrentProgramDays.test.tsx`); no recorren un refetch real.
