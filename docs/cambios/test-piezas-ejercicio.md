# Tests — piezas de la pantalla de ejercicio

- **Fecha:** 2026-12-20
- **PR:** rama `test/exercise-pieces`
- **Encargo:** deuda del PR 190 (trocear `ExerciseScreen`).

## Qué cambió

Solo tests (y un archivo de datos inventados, `fixtures-exercise.ts`), sin tocar código de la app:

- `ExerciseNav.test.tsx`: un enlace por ejercicio, solo el actual con `aria-current="step"`, hecho y saltado pintados como hechos, el medio hecho no, y el actual sigue pintado como actual aunque esté hecho.
- `ExerciseStepper.test.tsx`: "Anterior" deshabilitado en el primero, "Siguiente" en el último, ambos con un solo ejercicio, y cada botón llama a `onGo` con el vecino.
- `ExerciseSets.test.tsx`: una tarjeta por serie y "+ Serie" llama a `onAdd`; en `MAX_SETS` el botón desaparece. El `SetEditor` va simulado (tiene sus propios tests).

Cada test se comprobó con un mutante (quitar la protección de la pieza): falla.

## Decisiones

### D-test-piezas-1 · "Hecho" del `ExerciseNav` se comprueba por la clase de color
- **Decisión:** el estado hecho/pendiente solo existe como clase CSS (`bg-primary/45`), así que el test mira esa clase.
- **Por qué:** añadir un atributo accesible solo para el test cambiaría la app; si algún día hace falta, se añade `aria-label` con el estado y el test pasa a usarlo.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- La barra no dice a un lector de pantalla qué ejercicios están hechos. Mejora de a11y pendiente (cambia textos i18n, por eso no va aquí).
