# Auditoría de flujos: arranque robusto y `next` seguro (puntos 5 y 6)

- **Fecha:** 2026-12-21
- **Rama:** `fix/arranque-robusto`

## Qué cambió

- **(5) Caché dañada ya no deja la app en blanco.** `restoreQueryCache` envuelve `hydrate` en `try/catch`: si falla, registra con `errorName`, vacía el cliente y borra la clave `query-cache`; la app arranca sin caché. El esquema de lo guardado ahora exige `queryHash` y `state` en cada consulta. Si el arranque entero falla (`main.tsx`), `showStartupError` pinta sin React un aviso traducido (`core.errors.startFailed`; en los dos idiomas si i18n no cargó) con botón "Reintentar" de 44 px, en vez de una pantalla en blanco.
- **(6) `safeNextPath` rechaza caracteres de control** (< 0x20 y 0x7f): los navegadores los quitan al interpretar la dirección y `/\t/otra.web` se convertiría en `//otra.web`.

Tests: hydrate que lanza, esquema, `startup-error`, `safeNextPath`. Mutantes verificados (la parte del esquema se solapa con el `try/catch`: el resultado observable es el mismo).

## Deuda

- Cuando el arranque falla antes de cargar i18n, el aviso sale en inglés y español juntos.
