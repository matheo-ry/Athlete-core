# scripts

Scripts de ayuda del repositorio. Todos en Node (sin bash), para que funcionen en Windows, macOS y Linux.

- `new-module.mjs`: crea un módulo copiando `src/modules/_template`. Se usa con `npm run new:module <nombre>`.
- `pre-push.mjs`: lo ejecuta el hook de Git antes de subir. Impide subir `main` y lanza `npm run check`.
- `db-types.mjs`: genera los tipos de la base de datos en `src/core/supabase/database.types.ts` (`npm run db:types`). Con `--check` falla si no están al día; lo usa el CI.
- `android-build.mjs`: genera el APK de pruebas de Android contra staging en `build/athlete-core-staging.apk` (`npm run android:build`). Busca solo el Java y las herramientas que instala Android Studio. Guía: `android/README.md`.
- `android-bundle.mjs`: genera el AAB firmado para Google Play en `build/athlete-core-<versión>.aab` (`npm run android:bundle`). Para antes de compilar si falta la firma o la versión no vale. Sus funciones puras están en `android-release.mjs` (con test). Guía: `docs/referencia/guia-google-play.md`.
- `android-tools.mjs`: lo común de los dos scripts de Android (buscar Java y el SDK, ejecutar pasos).
- `eslint-alias-resolver.cjs`: enseña a ESLint a resolver el alias `@/`, para poder comprobar las fronteras.
- `eslint-boundaries.test.mjs`: test de las fronteras de arquitectura. Pasa por ESLint imports prohibidos y permitidos; si alguien afloja `eslint.boundaries.js` o `eslint.config.js`, falla. Se ejecuta con `npm run test`.
- `cloudflare-pages.test.mjs`: lee `public/_redirects` y `public/_headers` y comprueba las reglas que necesita la web en Cloudflare Pages (PR 4.2). Se ejecuta con `npm run test`.
- **Qué no va aquí:** código de la app (va en `src/`) ni migraciones (van en `supabase/`).
