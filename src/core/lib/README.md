# core/lib

Utilidades puras que usa toda la app: unidades de peso (kg/lb), fechas, logger y `cn`. Sin React y sin Supabase.

`device-drafts.ts`: el prefijo de los borradores que los módulos guardan en el dispositivo (lo que un usuario deja a medias, como una rutina) y `clearDeviceDrafts()`, que los borra todos al cerrar sesión (D-099).

`error-reporting.ts` y `sentry.ts`: avisos de errores (D-fase4-3, D-fase4-12). `initErrorReporting()` se llama al arrancar (`main.tsx`); si hay DSN, carga Sentry con `import()` dinámico y conecta `logger.error`, que desde entonces envía cada error a Sentry además de escribirlo en la consola. Solo errores, sin trazas ni grabación de sesiones, y `beforeSend` quita emails y tokens y borra el usuario antes de enviar. Sin DSN, nada de esto se carga. En el contexto de un registro, un error se pasa con `errorName(error)` (su tipo), nunca con `error.message`: su texto puede llevar rutas o claves con datos personales (D-pulido-core-2). `initErrorReporting` acepta además `release` (opcional): la versión que corre (`athlete-core@0.1.0+abc1234`), para que Sentry agrupe los errores por versión; vacío o ausente, no se envía.
- `fetch-all-pages.ts`: `fetchAllPages` (lee una consulta entera por páginas de 1.000, con orden estable), `chunk` e `IN_BATCH_SIZE` (lotes de 100 ids para un `.in()`). La API corta cada respuesta en 1.000 filas sin avisar; lo usan `programs`, `insights`, `exercises` y `core/tenancy`.
