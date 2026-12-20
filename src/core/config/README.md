# core/config

Variables de entorno validadas con Zod (`env`). Es el único sitio que lee `import.meta.env`.

Desde la Fase 1, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` son obligatorias (DECISIONES D-025): sin ellas la app no arranca y el error dice qué falta. En local salen de `npx supabase status`. Los tests unitarios usan unos valores de mentira, puestos en `vite.config.ts`.

`VITE_PUBLIC_APP_URL` es opcional: la dirección pública de la web, para los enlaces de invitación (`/join?code=…`). Sin ella se usa la dirección desde la que se ve la app. Hay que ponerla cuando la web esté publicada (P-03), y en la app de móvil.

`VITE_SUPPORT_EMAIL` es opcional: el email de soporte que sale en la página pública `/legal/delete-account` (D-fase4-18). Si se pone, tiene que ser un email válido; sin él, esa línea no se muestra.

`VITE_ALLOW_WEB_WORKOUTS` es opcional (`true` o `false`, por defecto `false`): deja registrar entrenos en el navegador **solo en desarrollo y en los tests** (DECISIONES D-116). En cualquier `vite build` (`PROD`) se ignora, así que nunca llega a la web publicada. Quien pregunta si se puede registrar un entreno es `canLogWorkouts()` de `core/native`.

`VITE_SENTRY_DSN` es opcional: el DSN de Sentry para los avisos de errores (D-fase4-3). Vacía, Sentry queda apagado y su paquete ni se descarga. El DSN no es secreto (va en la web publicada), pero tampoco se sube a Git: va en `.env.local` y en las variables del entorno de publicación.

`VITE_APP_RELEASE` **no es una variable que se configure**: la fija el build con `define` desde `vite.config.ts` (`athlete-core@<versión>+<commit>`). Ponerla en `.env.local` o en Cloudflare no tiene efecto.
