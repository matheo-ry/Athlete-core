# fix — Test del historial que caducaba con el calendario

- **Fecha:** 2026-11-30
- **PR:** rama `fix/test-fecha-historial`

## Qué cambió

`ClientWorkoutsPage.test.tsx` usaba un entreno de "ayer" con fecha fija (23-nov-2026) y el reloj real. Desde el 30-nov-2026 a las 11:00 UTC ese entreno tiene más de 7 días, ya no se puede corregir y 5 tests fallaban en `main` y en el CI de todos los PR. Ahora el test fija el reloj (solo `Date`) al 24-nov-2026.

## Decisiones

### D-fix-test-fecha-historial-1 · Los tests que dependen de "hoy" fijan el reloj
- **Decisión:** un test con fechas fijas que compara con el momento actual usa `vi.useFakeTimers({ toFake: ['Date'] })` y `vi.setSystemTime(...)`, y `vi.useRealTimers()` al terminar. Solo se finge `Date`, para que `findBy` y `userEvent` sigan con temporizadores reales.
- **Por qué:** si no, el test pasa el día que se escribe y falla sin tocar nada días después.

## Lo que debe saber el siguiente

Lo encontró el carril B de la Fase 5 al pasar `npm run check` del 5.3. No cambia código de la app.

## Deuda

Ninguna.
