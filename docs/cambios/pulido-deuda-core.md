# Pulido — deuda de la auditoría en `src/core/`

- **Fecha:** 2026-12-20
- **PR:** #N (rama `fix/deuda-core-auditoria`)

## Qué cambió

Arreglos pequeños de `src/core/` que dejó la auditoría, cada uno con un test que falla sin el arreglo (comprobado con mutante: código de `main` + tests nuevos → 7 fallos en `core/` y los de plurales):

- **Fuga a Sentry (`error-reporting.ts`):** `scrubValue` devolvía el objeto **original, sin limpiar**, la segunda vez que lo veía (un objeto compartido entre dos campos del evento o una referencia cíclica). Ahora guarda la copia limpia de cada objeto en un `WeakMap` y la reutiliza: los ciclos se conservan como ciclos de la copia y nada sale sin pasar por `scrubText`.
- **Plurales:** `app.billing.seatsUnlimited` y `clients.seats.unlimited` pasan a `_one` / `_other` en `en` y `es`, con `count` (antes "1 clients · no limit").
- **`Checkbox`:** la fila de 44 px es ahora un `<label>` entero, como decía su comentario; antes solo el texto marcaba la casilla.
- **`device-store`:** `safely()` (el `localStorage` del navegador) registra el fallo con `logger.warn` (acción y mensaje del error, sin clave ni valor).
- **`share.ts`:** los fallos de Filesystem/Share en la app y de la descarga en la web se registran con `logger.error` (sin el nombre del archivo). Cancelar no se registra.
- **`HealthConsentPromptProvider`:** el `catch` de `grant()` registra el error antes de mostrar el fallo.
- **Tests nuevos:** `logger.test.ts`, `error-reporting.test.ts`, `cn.test.ts`, `Checkbox.test.tsx`, `HealthConsentPromptProvider.test.tsx`, `SeatsSummary.test.tsx`, y casos nuevos en `device-store`, `share` y `BillingPage`.

## Decisiones

### D-pulido-core-1 · El fallo del `localStorage` es `warn`, no `error`
- **Decisión:** `safely()` registra con `logger.warn`.
- **Por qué:** en modo privado estricto falla en cada lectura; es una limitación del navegador, no un fallo de la app, y con `error` llenaría Sentry de avisos repetidos.
- **Revisar si:** se quiere saber en Sentry cuánta gente usa la web sin almacenamiento.

### D-pulido-core-2 · Ni nombres de archivo ni claves en esos registros
- **Decisión:** los registros nuevos llevan solo la acción y `error.message`.
- **Por qué:** el nombre del Excel puede llevar el nombre del cliente y las claves del almacén el id del usuario (AGENTS.md §4).

## Lo que debe saber el siguiente

- `scrubText` no se exporta desde `core/lib`: nadie fuera de `core/lib` lo necesita hoy.
- El test de `SeatsSummary` carga a mano los textos del módulo `clients` con `loadModuleTranslations` (sin montar la app).

## Deuda

- `copyText` en `share.ts` sigue devolviendo `false` sin registrar: es el caso normal de "el navegador no deja copiar" y no tocaba.
