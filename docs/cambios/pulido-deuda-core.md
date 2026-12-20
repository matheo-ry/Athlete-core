# Pulido — deuda de la auditoría en `src/core/`

- **Fecha:** 2026-12-20
- **PR:** #203 (rama `fix/deuda-core-auditoria`)

## Qué cambió

Arreglos pequeños de `src/core/` que dejó la auditoría, cada uno con un test que falla sin el arreglo (comprobado con mutante: código de `main` + tests nuevos → 7 fallos en `core/` y los de plurales):

- **Fuga a Sentry (`error-reporting.ts`):** `scrubValue` devolvía el objeto **original, sin limpiar**, la segunda vez que lo veía (un objeto compartido entre dos campos del evento o una referencia cíclica). Ahora guarda la copia limpia de cada objeto en un `WeakMap` y la reutiliza: los ciclos se conservan como ciclos de la copia y nada sale sin pasar por `scrubText`.
- **Plurales:** `app.billing.seatsUnlimited` y `clients.seats.unlimited` pasan a `_one` / `_other` en `en` y `es`, con `count` (antes "1 clients · no limit").
- **`Checkbox`:** la fila de 44 px es ahora un `<label>` entero, como decía su comentario; antes solo el texto marcaba la casilla.
- **`device-store`:** `safely()` (el `localStorage` del navegador) registra el fallo con `logger.warn` (la acción y el tipo del error). `logStoreError`, en el mismo archivo, también pasa a registrar solo el tipo.
- **`share.ts`:** los fallos de Filesystem/Share en la app y de la descarga en la web se registran con `logger.error` (la vía y el tipo del error). Cancelar no se registra. `copyText` registra con `logger.warn` cuando el navegador no deja copiar (solo el tipo del error).
- **`HealthConsentPromptProvider`:** el `catch` de `grant()` registra el tipo del error antes de mostrar el fallo.
- **`errorName(error)`** nuevo en `core/lib`: da el tipo del error (`QuotaExceededError`, `TypeError`…) o `Unknown`, nunca su texto.
- **Tests nuevos:** `logger.test.ts`, `error-reporting.test.ts`, `cn.test.ts`, `Checkbox.test.tsx`, `HealthConsentPromptProvider.test.tsx`, `SeatsSummary.test.tsx`, y casos nuevos en `device-store`, `share` y `BillingPage`.

## Decisiones

### D-pulido-core-1 · El fallo del `localStorage` es `warn`, no `error`
- **Decisión:** `safely()` registra con `logger.warn`.
- **Por qué:** en modo privado estricto falla en cada lectura; es una limitación del navegador, no un fallo de la app, y con `error` llenaría Sentry de avisos repetidos.
- **Revisar si:** se quiere saber en Sentry cuánta gente usa la web sin almacenamiento.

### D-pulido-core-2 · En estos registros, el tipo del error y nunca su `message`
- **Decisión:** los registros nuevos llevan la acción y `errorName(error)`; nunca `error.message`.
- **Por qué:** el texto de los errores de Capacitor lleva la ruta del archivo, y el nombre del Excel lleva el del cliente (`buildExcelFileName`); el de `QuotaExceededError` de Chrome lleva la clave `user.<uuid>.<nombre>`. Los registros acaban en Sentry (los `warn`, como migas de pan), y `scrubText` solo quita emails y tokens (AGENTS.md §4). Lo pidió la revisión de ARQUITECTO.
- **Revisar si:** hace falta más detalle para depurar: añadir un código conocido, nunca el texto.

## Lo que debe saber el siguiente

- `scrubText` no se exporta desde `core/lib`: nadie fuera de `core/lib` lo necesita hoy.
- El test de `SeatsSummary` carga a mano los textos del módulo `clients` con `loadModuleTranslations` (sin montar la app).

## Deuda

- Otros registros de `src/core/` siguen mandando `error.message` (`useAuthAction`, `sentry.ts`, `client-profile-tabs`, `HomeCardContent`, `app-links`, `app-resume`, `haptics`, `local-notifications`, `native-shell`, `upload-queue`). Conviene revisar uno a uno si su texto puede llevar datos personales y pasarlos a `errorName`; no tocaba en este PR.
