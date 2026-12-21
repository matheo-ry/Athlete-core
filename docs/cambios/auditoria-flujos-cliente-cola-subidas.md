# Auditoría de flujos: la cola de subidas (puntos 9 y 2, parte cliente)

- **Fecha:** 2026-12-21
- **Rama:** `fix/cola-subidas`

## Qué cambió

`src/core/native/upload-queue.ts` (la tarea lo pedía; zona protegida):

- **(9) Un elemento dañado ya no borra la cola.** Antes, si un elemento no pasaba el esquema, `read` devolvía `[]` y la siguiente escritura borraba TODA la cola. Ahora se lee como lista y se valida elemento a elemento: lo válido se conserva y lo dañado se aparta en `user.<id>.upload-queue.damaged` (no se pierde) y se registra con `errorName`, sin contenido.
- **(9) Lo que falla siempre ya no bloquea para siempre.** Un error mal clasificado como `retry` frenaba toda la cola. Al llegar a 5 intentos (`MAX_BLOCKING_ATTEMPTS`), el elemento pasa al final y la subida sigue con el resto en la misma pasada (una sola vez por revisión).
- **(2) Acceso en pausa.** Nuevo resultado de envío `'paused'` (impago, negocio suspendido, prueba terminada). No es un rechazo: el elemento sigue `pending`, sin gastar intentos (sin tope), con `pausedUntil = ahora + 6 h` (`PAUSED_RETRY_MS`); hasta entonces `process` no lo toca, y no frena a los demás. Un cambio nuevo del mismo entreno (`enqueue`) vuelve a intentarlo. `UploadRun.paused` avisa a `useUploadPending`, que programa el siguiente intento a 6 h.
- **Aviso:** la insignia de `WorkoutsService` dice "Se subirá cuando vuelvas a tener acceso" (en/es) aunque haya conexión. Al no ser `rejected`, no sale "ya no tienes acceso" ni el botón "Entendido" que borra.

## Contrato con el carril A

`UploadResult` ya incluye `'paused'`. **Falta** la traducción en `sync-workout-api.ts` (`uploadResultFor`): cuando el servidor responda el error `access_paused`, devolver `'paused'`. No la he tocado (lo hace el carril A); `sendSetup` (`setups-api.ts`) igual si procede.

## Decisiones

### D-aud-cola-1 · Lo dañado se aparta, no se borra
- Se guarda en una clave aparte para poder inspeccionarlo; no se reintenta.

### D-aud-cola-2 · Pasar al final, no tope de intentos, para lo que atasca
- Un tope que descarte perdería entrenos; mover al final deja que el resto suba y el elemento sigue reintentándose.

### D-aud-cola-3 · `pausedUntil` opcional en el esquema
- Las colas guardadas antes de este cambio no lo traen y siguen siendo válidas.

## Deuda

- Una lectura que falla a nivel de almacén (no de esquema) sigue devolviendo "sin nada"; `DeviceStore.read` no distingue ambos casos.
- Salir de un coach (`LeaveCoachList`) con subidas en pausa sigue ofreciendo descartarlas con su aviso de siempre.
