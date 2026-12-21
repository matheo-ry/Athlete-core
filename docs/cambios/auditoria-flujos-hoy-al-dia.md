# Auditoría de flujos: "hoy" se recalcula (punto 5)

- **Fecha:** 2026-12-21
- **Rama:** `fix/hoy-se-recalcula`

## Qué cambió

`useMemo(() => localToday(), [])` calculaba "hoy" una sola vez: al retomar la app por la mañana se seguía usando el día de ayer ("Hoy toca" equivocado, días faltados mal contados). Nuevo hook `useLocalToday()` (`programs/shared/useLocalToday.ts`, exportado por `programs`) que recalcula la fecha **al volver a la app** (`onAppResume`: `appStateChange` en la app, `visibilitychange` en el navegador) y **al pasar la medianoche** con la app a la vista (temporizador a la próxima medianoche local + 1 s, que se vuelve a armar). Se usa en `useClientToday`, `ClientProgramPage`, `AssignForm`, `AssignedList`, `ClientProgramTab`, `CoachAlertsCard` e `insights/useClientSummary`.

Test `useLocalToday.test.tsx` con reloj falso: cruza la medianoche y vuelta a la app con el reloj avanzado. Mutantes verificados (sin resume / sin medianoche fallan).

## Decisiones

### D-aud-hoy-1 · Hook en `programs`, no en `core`
- `localToday` y el calendario son de `programs`; `insights` ya puede importarlo (fronteras de 7.1).

### D-aud-hoy-2 · Las llamadas puntuales siguen con `localToday()`
- Las que se evalúan en el momento de una acción o de una consulta (`useClientProgramAction`, `weekly-target-api`, `offline-snapshot-api`) ya leen la fecha actual: no necesitan el hook.

## Deuda

- `BlockOverview` y `BlockDays` usan `today ?? localToday()` como valor por defecto en el render; reciben `today` de arriba en las pantallas que importan.
