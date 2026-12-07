# Pulido — versión (release) en Sentry

- **Fecha:** 2026-12-07
- **PR:** rama `fix/sentry-release`
- **Encargo:** lote de pulido, grupo producto (g). La tarea pide expresamente tocar `src/core/lib/sentry.ts` y `vite.config.ts` (zona protegida).

## Qué cambió

- `ErrorReportingConfig` admite `release` opcional; `initErrorReporting` se lo pasa a `Sentry.init` solo si existe. Test nuevo (con y sin).
- `vite.config.ts`: `define` de `import.meta.env.VITE_APP_RELEASE` = `athlete-core@<versión de package.json>+<7 primeros del commit>`. El commit sale de `GITHUB_SHA` (CI) o `CF_PAGES_COMMIT_SHA` (Cloudflare); en local, `dev`.
- `main.tsx` lee esa variable y la pasa.

## Decisiones

### D-pulido-sentry-1 · Cambio mínimo en la configuración raíz
- **Decisión:** una sola propiedad `define` y tres líneas para leer `package.json`; sin plugin de Sentry ni subida de mapas de código.
- **Por qué:** agrupar por versión no necesita más, y sin DSN nada de esto se usa. No añade dependencias.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Lo que debe saber el siguiente

- El `release` es un texto: sin mapas de código subidos, las trazas siguen minificadas. Subirlos exige una dependencia (`@sentry/vite-plugin`) y un token en el CI: propuesta aparte.

## Deuda

- Las compilaciones del móvil (Android/iOS) no definen `GITHUB_SHA` si se hacen en local: salen como `+dev`.

## Segunda ronda (revisión del PR 188)

- `vite.config.ts` usa `||` para que un `GITHUB_SHA` vacío caiga a `CF_PAGES_COMMIT_SHA` o `dev` (antes habría salido `athlete-core@0.1.0+`).
- Tests de `sentry.ts`: con release / sin release separados; sin release se cubre `null`, `undefined` y cadena vacía (fallan si la condición pasa a `!== null`).
- READMEs de `core/lib` y `core/config`: `release` y que `VITE_APP_RELEASE` la fija el build (no tiene efecto ponerla en `.env.local` o en Cloudflare).
- Deuda: `GITHUB_SHA` en el CI de un PR es el commit de fusión temporal; los builds locales salen como `+dev`; no hay test del cableado vite→main (un test que lea el `define` de `vite.config.ts` lo cubriría).
