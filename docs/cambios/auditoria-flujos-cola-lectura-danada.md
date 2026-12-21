# Auditoría de flujos: la cola no se reescribe sobre una lectura fallida

- **Fecha:** 2026-12-21
- **Rama:** `fix/cola-lectura-danada`

## Qué cambió

Seguimiento de `auditoria-flujos-cliente-cola-subidas.md`:

1. **No pisar la cola si no se puede leer.** `DeviceStore.read` devolvía `null` igual para "no hay nada", "el almacén falló" y "está dañado"; la cola lo leía como `[]` y el siguiente `enqueue` reescribía la clave con un solo elemento (se perdía todo lo pendiente). Nuevo `DeviceStore.readRaw` que distingue `missing | ok | unreadable | corrupt`. Si falla la lectura, `update` lanza `upload_queue_unreadable` y no escribe (el llamante, `useSaveActiveWorkout`, falla y el entreno sigue en el teléfono). Si lo guardado no es JSON o no es una lista, se aparta entero a la clave de dañados y se registra con `errorName`.
2. **Se comprueba la escritura de dañados.** Si `store.write` de la clave de dañados falla, `update` lanza `upload_queue_damaged_not_saved` y no toca la cola: lo dañado no se quita de donde está si no se pudo guardar aparte.
3. **`pausedUntil` se limpia** también al reintentar (`retry`) y al rechazar; y la insignia de `WorkoutsService` solo habla de pausa si `pausedUntil > ahora` (reloj que se actualiza cada minuto).
4. **`removeTenant` también filtra lo dañado** de ese negocio (entradas con `tenantId` igual); lo que no se sabe de quién es se conserva.

Tests nuevos fuera del `describe('retryDelayMs')`, en `describe('upload queue · robustez')`, más `readRaw` en `device-store.test.ts`. Mutantes verificados para cada punto.

## Decisiones

### D-aud-cola2-1 · Fallar al encolar antes que perder la cola
- Un `enqueue` que falla es visible y recuperable (el entreno sigue en el teléfono); una cola pisada no.

### D-aud-cola2-2 · `clear()` no cambia
- Sigue siendo la pérdida deliberada del cierre de sesión (D-118), con su aviso existente.

## Deuda

- `list`/`process` ante una lectura fallida ven la cola como vacía (solo lectura); se reintenta en la siguiente vuelta.
