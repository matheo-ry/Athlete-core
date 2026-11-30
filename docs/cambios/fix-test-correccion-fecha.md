# Arreglo — test de corrección con fecha fija

- **Fecha:** 2026-11-30
- **PR:** rama `fix/test-correccion-fecha`

## Qué cambió

`ClientWorkoutsPage.test.tsx` usaba un entreno "de ayer" con fecha fija (2026-11-23 11:00 UTC). El 2026-11-30 a las 11:00 UTC se cumplieron los 7 días de corrección y 5 tests empezaron a fallar en cualquier rama, `main` incluida. Ahora el entreno se fecha respecto a la hora en que corre el test. No cambia código de la app.

## Decisiones

Ninguna.

## Lo que debe saber el siguiente

- En los tests que dependen de "hace menos de N días", las fechas van relativas a `Date.now()` (o con `vi.setSystemTime`), nunca fijas.

## Deuda

Ninguna.
