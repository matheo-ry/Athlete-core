# Fase 4 — Diseño (Pilotos)

- **Fecha:** 2026-11-29
- **PR:** rama `docs/fase-4-diseno` (solo documentación)

## Qué cambió

Diseño completo de la Fase 4 para ejecutarla sin el propietario: 14 PR de Claude en dos carriles (como mucho dos a la vez), sus prompts en `docs/PROMPTS.md` §8 y la lista de tareas del propietario. Lo que necesita cuentas de Apple, Google, abogado o dominio se prepara hasta donde se puede y queda como tarea del propietario con sus pasos exactos.

## Decisiones

### D-fase4-1 · Borrar cuenta, borrar datos de un cliente dado de baja y descargar los propios datos (decisión del propietario)
- **Decisión:** el propietario da su **OK escrito** (lo crítico de D-148, punto 2: borrar datos) para construir: borrar la cuenta desde la app, borrar para siempre los datos de un cliente dado de baja y descargar los propios datos. **Solo en local y en staging**, con tests de RLS y de aislamiento. **Producción nunca** (regla de oro 12).
- **Alcance del OK:** los PR 4.3a, 4.3b, 4.4a, 4.4b y 4.10 de `docs/PROMPTS.md` §8, y su fusión por el chat de fusión con el CI en verde.
- **Por qué:** lo piden las tiendas (borrar la cuenta desde la app) y las normas europeas (D-055, D-060).

### D-fase4-2 · La web, en Cloudflare Pages (decisión del propietario)
- **Decisión:** cierra P-03. La web se publica en Cloudflare Pages. Los agentes solo preparan la configuración y la guía; **crear la cuenta y publicar es del propietario**.
- **Por qué:** decisión del propietario.

### D-fase4-3 · Avisos de errores con Sentry (decisión del propietario)
- **Decisión:** cierra P-10 en la parte de errores. Sentry con `@sentry/react`; el propietario da su **OK escrito para esa dependencia**. Si no hay DSN en las variables de entorno, Sentry queda apagado y la app no lo carga.
- **Por qué:** decisión del propietario.

### D-fase4-4 · Nada de pagos, cuentas externas ni claves reales (decisión del propietario)
- **Decisión:** los agentes no crean cuentas, no pagan nada y no usan claves reales. Lo que necesite cuentas de Apple o Google, abogado o dominio se prepara hasta donde se pueda sin ellas y queda como **tarea del propietario** (lista P4-x de `docs/PROMPTS.md` §8), con sus pasos exactos.
- **Por qué:** decisión del propietario.

### D-fase4-5 · Todos los PR los hace Claude, en dos carriles
- **Decisión:** los 14 PR de la Fase 4 son de Claude, cada uno en su chat y su worktree. Van en **dos carriles**: el carril A usa la base local o toca `src/app` y los textos comunes (`src/core/i18n/locales`); el carril B no usa la base local ni esos archivos. Dentro de cada carril, en serie; entre carriles, a la vez. Así nunca corren más de dos PR, ni dos sobre la misma carpeta de módulo, los mismos archivos o la base local (GUIA-GIT §15).
- **Por qué:** el propietario no está y el orquestador lanza un chat por PR. Con dos carriles fijos no hay que pensar en cada momento qué puede ir a la vez.

### D-fase4-6 · Los PR de base de datos esperan a #110 y #111
- **Decisión:** el 4.3a no empieza hasta que los PR #110 (3.10b) y #111 (3.19) de Gemini estén fusionados o cerrados: los dos traen migraciones y tocan `supabase/`. Mientras, el carril A empieza con el 4.2 (que pasa del carril B al A) y el B sigue su orden.
- **Por qué:** dos PR a la vez sobre `supabase/` chocan en las migraciones y en la base local. La exportación (4.3b) además debe incluir las columnas nuevas (`note`, `is_warmup`).

### D-fase4-7 · Dejar a un coach
- **Decisión:** el cliente puede dejar a un coach desde "Mis espacios". En la base de datos es lo mismo que una baja (`archived`, D-055), con su propio apunte en `audit_log` (`member.left`). Libera la plaza al momento. Para volver, el coach lo reactiva, como en D-055. El dueño no puede dejar su propio negocio. Si hay entrenos sin subir, se avisa antes, como al cerrar sesión (D-118). Al unirse con el código de un coach del que está de baja, el mensaje pasa a ser neutro: "No estás activo con este coach. Pídele que te reactive" (antes decía "Tu coach te ha dado de baja", que ya no es siempre cierto).
- **Por qué:** D-055 dejó para la Fase 4 que el cliente pudiera dejar a un coach. Usar el mismo estado no cambia la decisión del propietario de D-055 (solo el coach reactiva) y no necesita columnas nuevas.

### D-fase4-8 · Borrar para siempre los datos de un cliente dado de baja
- **Decisión:** solo el dueño del negocio, solo con clientes **dados de baja** (nunca activos), desde la pestaña "Dados de baja", escribiendo la palabra `BORRAR` (`DELETE` en inglés) para confirmar. Borra, **solo en ese negocio**: sus entrenos (con ejercicios y series), sus rutinas asignadas, días faltados y regla del día saltado, peso, medidas, consentimiento de salud, set-ups y su pertenencia. Queda en `audit_log` `member.purged` con el identificador del usuario (un uuid, sin nombre ni email). La cuenta de la persona no se toca (D-055). Después, si vuelve con el código, entra como cliente nuevo.
- **Por qué:** el coach decide sobre los datos de sus clientes (ATHLETE CORE los trata por su encargo, D-060). Exigir la baja antes y una palabra escrita evita borrados por un toque.

### D-fase4-9 · Borrar la cuenta
- **Decisión:** en "Cuenta" (perfil del cliente y ajustes del coach), "Borrar mi cuenta". Se confirma **con la contraseña** (se vuelve a entrar con ella antes de borrar: protege un móvil desbloqueado en manos de otro).
  - **Si es dueño de un negocio con clientes activos**, no deja: "Primero da de baja a tus clientes". Sin clientes activos, se borra su negocio entero (con los datos de sus clientes dados de baja, su marca y su catálogo) y el logo (la app lo quita de Storage antes de llamar a la base de datos; si falla, se registra y sigue).
  - **Como cliente**, se borran sus datos en todos sus espacios (lo mismo que D-fase4-8) y su perfil, y queda `member.account_deleted` en el `audit_log` de cada negocio, sin datos personales.
  - Al final se borra el usuario de `auth.users`, se cierra la sesión y se vacía lo guardado en el dispositivo (cola de subida, caché de consultas, último espacio).
- **Por qué:** las tiendas exigen borrar la cuenta desde la app. Pedir antes la baja de los clientes evita que un coach deje a sus clientes sin acceso por un toque.

### D-fase4-10 · Descargar mis datos
- **Decisión:** "Descargar mis datos" en "Cuenta" genera un JSON con **solo lo de la persona**: perfil, espacios (nombre del negocio y rol), consentimientos, entrenos con ejercicios y series, peso, medidas, set-ups, días faltados y las rutinas que tiene asignadas. Nada de otros usuarios. Nombre `athlete-core-mis-datos-AAAA-MM-DD.json` (`my-data` en inglés). En la web se descarga; en la app se comparte con el menú del móvil (`core/native`, como el Excel). Incluye `schema_version` y `generated_at`.
- **Por qué:** el derecho de portabilidad pide un formato estructurado y legible por máquina. El Excel (3.18) ya cubre los entrenos para leerlos a mano.

### D-fase4-11 · Borrar y exportar con funciones de la base de datos, sin Edge Functions
- **Decisión:** `leave_coach`, `purge_client_data`, `delete_my_account` y `export_my_data` son funciones `security definer` con `search_path = ''`, permisos solo para `authenticated` y tests pgTAP. Nada de Edge Functions ni de la clave `service_role`. Los nombres son orientativos; lo que hacen, no.
- **Por qué:** sin secretos (regla de oro 3), funcionan igual en local y en staging, y se prueban con pgTAP como el resto. Borrar de `auth.users` desde una función del dueño `postgres` es posible en Supabase.

### D-fase4-12 · Sentry: solo errores y sin datos personales
- **Decisión:** solo errores (sin trazas de rendimiento ni grabación de sesiones). `sendDefaultPii: false`; un `beforeSend` quita emails de los textos y no se envía ni el usuario ni el negocio. Se carga con `import()` dinámico solo si hay DSN, para no pesar en la app cuando está apagado. El `logger.error` de `core/lib` lo envía a Sentry. Solo el SDK de JavaScript (también dentro de la app del móvil); los fallos nativos de Android e iOS quedan como deuda. Proyecto de Sentry en la región de la UE.
- **Por qué:** es lo que pide P-10 sin abrir otro frente de privacidad. Grabar sesiones capturaría pesos y medidas (datos de salud, D-126).

### D-fase4-13 · Cloudflare Pages conectado a GitHub, sin herramientas nuevas
- **Decisión:** la web se publica conectando el repositorio en el panel de Cloudflare (no `wrangler`, sin dependencias nuevas). `public/_redirects` para que las rutas de la SPA funcionen al recargar y `public/_headers` con cabeceras de seguridad y caché. Cada PR tiene vista previa. **Mientras no exista el proyecto de producción de Supabase, las dos variantes (producción y vistas previas) apuntan a staging** (`VITE_APP_ENV=staging`). La política de seguridad de contenido (CSP) queda como deuda: depende de las direcciones de Supabase y Sentry de cada entorno.
- **Por qué:** lo más simple que el propietario puede montar solo, con una guía.

### D-fase4-14 · iOS con `@capacitor/ios`
- **Decisión:** el proyecto nativo `ios/` se genera con `@capacitor/ios`, de la misma versión mayor que `@capacitor/android`. No es una librería nueva sino la plataforma iOS de Capacitor, ya elegido para el móvil (ARQUITECTURA, D-116, D-117); se anota igual en el archivo de `docs/cambios` del PR. Se compila en GitHub Actions con macOS solo cuando cambian `ios/`, `capacitor.config.ts` o `package.json`, o a mano (el repositorio es privado y los minutos de macOS cuentan 10 veces). TestFlight se sube a mano desde Actions con una clave de API de App Store Connect y firma automática.
- **Por qué:** el propietario usa Windows; sin un Mac, la compilación tiene que ser en la nube. La firma automática con clave de API evita gestionar certificados a mano.

### D-fase4-15 · Android para Google Play
- **Decisión:** `npm run android:bundle` genera el AAB de publicación. La firma sale de variables de entorno (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`); sin ellas, el script para y dice qué falta. Ningún archivo de firma entra en Git. `versionName` sale de `package.json` y `versionCode = mayor × 10000 + menor × 100 + parche`. El identificador `app.athletecore.mobile` sigue provisional hasta la tarea P4-9: una vez subido a Google Play no se puede cambiar.
- **Por qué:** sin claves reales (D-fase4-4) y sin que nadie tenga que recordar subir el número de versión.

### D-fase4-16 · Enlaces que abren la app: esquema propio ahora, https cuando haya dominio
- **Decisión:** la app abre `athletecore://join?code=XXXX` en Android e iOS, y `core/native` lleva esos enlaces a `/join?code=XXXX`. Solo se aceptan las rutas de una lista (hoy, `/join`), validadas con Zod. En la web del móvil, `/join` ofrece "¿Tienes la app? Ábrela". Los enlaces `https` que abren la app (App Links y Universal Links) necesitan dominio, la huella de firma y el Team ID de Apple: quedan para el PR 4.13, después de P4-3, P4-5 y P4-6, con las plantillas ya escritas en el 4.7.
- **Por qué:** el esquema propio se puede probar hoy en un Android sin dominio ni cuentas.

### D-fase4-17 · Entrar con Google y Apple, y con enlace por email, después de las cuentas
- **Decisión:** no se construyen hoy. Entrar con Google y Apple (D-047) es el PR 4.12, bloqueado por P4-6 y P4-8; entrar con un enlace por email (D-039) va en el 4.13, bloqueado por el dominio (P4-3). Mientras, se entra con contraseña o con código, que funcionan en todas partes.
- **Por qué:** sin las cuentas de Google Cloud y de Apple no se puede ni probar; un login a ciegas en `core/auth` es más riesgo que ayuda.

### D-fase4-18 · Textos legales: segundo borrador para el abogado
- **Decisión:** el 4.8 escribe la versión 2 de los borradores (privacidad, términos y condiciones para coaches con el acuerdo de encargado del tratamiento), con los proveedores reales (Supabase en la UE, Resend, Cloudflare, Sentry, Google y Apple), los plazos de conservación y cómo ejercer cada derecho dentro de la app (descargar, dejar a un coach, borrar). Siguen marcados como **borrador**: no cambia la versión que se guarda al aceptar (D-060) hasta que el abogado los apruebe. La página de reembolsos se aplaza a la Fase 5 (no hay pagos). Se añade la página pública `/legal/delete-account`, que Google Play exige como enlace web para pedir el borrado.
- **Por qué:** el abogado revisa mejor un texto completo que una lista de dudas. Cambiar la versión aceptada obligaría a todos a volver a aceptar un borrador.

### D-fase4-19 · Cómo se comprueba la fase
- **Decisión:** el propietario no prueba PR a PR (como en la Fase 3). Cada criterio de aceptación de §8 se comprueba con un test (unitario, pgTAP o e2e) o con un comando cuyo resultado se pega en el PR. Al final de la fase, el propietario hace una prueba completa (P4-13).
- **Por qué:** los PR se fusionan sin él; solo un test deja constancia.

### D-fase4-20 · El chat de fusión necesita el OK escrito en los PR críticos
- **Decisión:** para los PR marcados como críticos en §8 (4.3a, 4.3b, 4.4a, 4.4b y 4.10), el prompt del chat de fusión lleva esta línea: "Tienes mi OK (D-fase4-1) para fusionar este PR: borra datos solo en local y staging, nunca en producción." Sin ella, el chat para (PROMPTS §0).
- **Por qué:** D-148 exige el OK escrito en el prompt.

## Lo que debe saber el siguiente

- El diseño y los prompts están en `docs/PROMPTS.md` §8. Se ejecutan en el orden de "Orden de ejecución".
- Si al llegar al 4.3a siguen abiertos #110 o #111, aplica D-fase4-6.
- Ningún PR de esta fase toca producción. Las tareas P4-x son del propietario; los agentes no las hacen.
- El PR 4.11 (resumen) actualiza `CONTEXTO.md` y `docs/ESTADO.md` al final (D-153); ningún otro.

## Deuda

- CSP en `public/_headers` (D-fase4-13).
- Fallos nativos de Android e iOS fuera de Sentry (D-fase4-12).
- Avisos de caídas: solo con la tarea P4-10 (monitor externo); no hay nada en el código.
