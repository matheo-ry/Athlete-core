# Tests 1 — El aviso de 4 s de "Plan y facturación" se cancela al salir

- **Fecha:** 2026-12-07
- **Rama:** `fix/billing-timer-limpieza` (lote de estabilidad de tests, carril A)

## Qué cambió

- `src/app/coach/BillingPage.tsx`: `onPlanUpdated` guardaba un `setTimeout` de 4 s sin identificarlo. Ahora el id va en un `useRef`, se cancela el anterior si se vuelve a llamar y un `useEffect` lo limpia al desmontar.
- `BillingPage.test.tsx`: un test que comprueba que al desmontar se llama a `clearTimeout` con el id del temporizador de 4 s. **Falla sin el arreglo** (comprobado).

## Por qué

Con el negocio cambiando de plan, el temporizador sobrevivía a la pantalla y, en los tests, saltaba dentro de otro test (`refetch` sobre una consulta ya borrada): era el fallo intermitente de `BillingPage.test.tsx` visto en los `push`.

## Decisiones

- **D-tests-1-1:** el test comprueba `clearTimeout` con espías en lugar de relojes falsos: los relojes falsos de Vitest se llevan por delante los `findBy…` de Testing Library y harían el test más frágil que el fallo que arregla.

## Deuda

Ninguna.
