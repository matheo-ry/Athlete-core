# Fase 7 — Las notas del Resumen abren el entreno

- **Fecha:** 2026-12-21
- **Rama:** `feat/entrenos-abrir-desde-resumen`

## Qué cambió

Las notas del Resumen (`insights`) enlazan a `?tab=workouts&workout=<id>`, pero la pestaña "Entrenos" de la ficha no leía `workout`. Ahora `ClientWorkoutsTab` lo lee (`useSearchParams`) y `CoachWorkoutCard` recibe `isFocused`: si coincide, la tarjeta sale **desplegada**, se lleva a la vista (`scrollIntoView`, centrada) y recibe el **foco** (es un `role="group"` con el nombre del día y `tabIndex={-1}`, para teclado y lectores de pantalla). Un id inexistente o de otro cliente no coincide con ninguna tarjeta: no pasa nada. Se quita de `7.5-resumen-pestana.md` la deuda que lo anotaba.

Tests en `ClientWorkoutsTab.test.tsx` (los existentes ahora se renderizan dentro de un `MemoryRouter`, sin cambiar sus aserciones): abre + foco + scroll, sin parámetro queda plegado, id ajeno no hace nada. Probado con mutantes: sin abrir o sin foco, falla.

## Decisiones

### D-7.5b-1 · El estado manual manda sobre el parámetro
- **Decisión:** `isExpanded` es `boolean | null`; `null` = "sin tocar", y entonces abre `isFocused`. Si el coach pliega o despliega a mano, esa elección gana.
- **Por qué:** evita `setState` dentro de un efecto (regla de lint) y no pelea con el coach si ya pulsó el botón.

### D-7.5b-2 · Sin cambiar la URL ni mover a otra pestaña
- El parámetro se queda en la URL (como los demás de la ficha); no se limpia al abrir.

## Deuda

- Si el entreno señalado cae fuera de lo cargado (no es de ese cliente), no hay aviso: es el comportamiento pedido.
