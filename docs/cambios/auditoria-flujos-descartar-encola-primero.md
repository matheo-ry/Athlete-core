# Auditoría de flujos: descartar encola antes de borrar (detalle del PR 237)

- **Fecha:** 2026-12-21
- **Rama:** `fix/descartar-encola-primero`

`useDiscardActiveWorkout` borraba la copia local antes de encolar el descarte: si la cola no se podía leer o escribir (ahora `enqueue` falla en vez de pisarla), el descarte se perdía y el entreno quedaba abierto en la nube. Ahora se encola primero y después se actualiza la caché y se borra la copia, como al cerrar (D-aud-cliente-2). Si encolar falla, la mutación falla y el entreno sigue en el teléfono. Tests en `useSaveActiveWorkout.test.tsx` (orden y fallo de la cola), con mutante verificado.
