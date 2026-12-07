# Pulido — tests de cuatro hooks sin cubrir

- **Fecha:** 2026-12-07
- **PR:** rama `test/hooks-sin-cubrir`
- **Encargo:** lote de pulido, grupo producto (h). Solo tests: no cambia código de la app.

## Qué cubren

- `rest-timer-store.test.ts`: empezar, pausar, reanudar, ajustar, atajo, parar y sustituir; el aviso del móvil se programa o cancela según corresponda; sin descanso en marcha no hace nada.
- `useUnsavedChanges.test.ts`: guarda el borrador solo con cambios, ofrece recuperar uno de la misma versión, no ofrece uno de otra versión, descartar/forget lo borran, aviso del navegador solo con cambios, el bloqueo de salida no pregunta al guardar ni al cambiar de día.
- `useSignupForm.test.tsx`: validación de los cuatro campos, alta con datos recortados y versión de términos, motivo de fallo, `currentInput`.
- `useWorkoutLifecycle.test.tsx`: recordatorio de las 6 horas (programar/cancelar), cierre a las 12 horas (ya pasadas, por temporizador, una sola vez, no si lo tiene otro móvil, con o sin series hechas) y olvido de un entreno cerrado en otro móvil (cola, margen de 60 s, nube, entreno sin leer).

## Decisiones

### D-pulido-hooks-1 · Mocks de los hooks de datos, no de la red
- **Decisión:** `useWorkoutLifecycle` se prueba sustituyendo `useActiveWorkout`, `useWorkoutOwnership` y compañía.
- **Por qué:** el hook solo orquesta; lo que importa es cuándo llama a guardar, programar o olvidar.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los de rest-timer-store y useSignupForm siguen siendo de caracterización (ver segunda ronda).

## Segunda ronda (revisión del PR 187: mutantes)

- Los tests de «olvidar» (`useWorkoutLifecycle`) comprobaban de forma síncrona y daban verde sin la guarda. Ahora esperan los `await` pendientes y comprueban que ni la cola ni la nube se consultan; se añadieron los casos «sigue abierto en la nube» y «sin conexión», y `navigator.onLine` se restaura.
- Nuevos: desmontar cancela el temporizador de las 12 horas; al volver a la app con el plazo vencido se cierra.
- `useUnsavedChanges`: «Recuperar» se prueba con `dirty=false` para que solo un borrado accidental lo haga fallar.
- `rest-timer-store`: se comprueba el aviso programado en atajos y al sustituir un descanso. `useSignupForm`: contraseña y unidad de peso en la llamada, y `waitFor` en lugar de `await Promise.resolve()`.
- **Comprobado con mutantes** (quitar cada guarda, una a una; cada una hace fallar un test distinto): `!known`, `queued`, `isOpenThere`, `!navigator.onLine`, margen de 60 s, `clearTimeout`, segunda lectura de la cola y borrado al «Recuperar».
- Deuda: no se ha hecho el barrido de mutantes de `rest-timer-store` ni de `useSignupForm`.
