# Guía: publicar la web en Cloudflare Pages

Para el propietario. Paso a paso, sin programar. Es la tarea **P4-2** de `docs/PROMPTS.md` §8 (decisiones D-fase4-2 y D-fase4-13; los detalles técnicos, en `docs/cambios/4.2-web-cloudflare.md`).

Al terminar tendrás:

- La web publicada en una dirección `https://<nombre>.pages.dev`, que se actualiza sola cada vez que se fusiona algo en `main`.
- Una **vista previa** por cada Pull Request: Cloudflare comenta en el PR con su propia dirección para verlo antes de fusionar.

Mientras no exista el proyecto de producción de Supabase, **las dos (producción y vistas previas) usan la base de staging**, que solo tiene datos inventados.

> **Nunca pegues una contraseña, una clave `service_role` ni la contraseña de la base de datos en Cloudflare.** La única clave de Supabase que va aquí es la **publishable** (es pública: viaja dentro de la web). Esta guía no contiene ningún valor real: los sacas tú del panel de Supabase.

---

## 1. Crear la cuenta (5 minutos)

1. Entra en `https://dash.cloudflare.com/sign-up` y crea una cuenta gratuita con tu email. Confirma el email.
2. Activa la verificación en dos pasos: icono de tu perfil → **My Profile** → **Authentication** → **Two-Factor Authentication**.
3. No hace falta añadir ningún dominio ni tarjeta. El plan gratuito basta.

## 2. Conectar el repositorio de GitHub

1. En el menú de la izquierda: **Workers & Pages** → **Create application**.
2. Elige la pestaña o el enlace **Pages** (no "Workers") → **Import an existing Git repository** (o "Connect to Git").
3. Pulsa **Connect GitHub**. GitHub te pedirá permiso para instalar la aplicación de Cloudflare:
   - Elige **Only select repositories** y marca solo el repositorio de ATHLETE CORE.
   - Pulsa **Install & Authorize**.
4. De vuelta en Cloudflare, selecciona el repositorio y pulsa **Begin setup**.

## 3. Ajustes de compilación

En la pantalla **Set up builds and deployments**:

| Campo | Valor |
|---|---|
| Project name | `athlete-core` (será la dirección `athlete-core.pages.dev`; si está cogido, Cloudflare propone otro) |
| Production branch | `main` |
| Framework preset | `None` (o "React (Vite)": da igual, los campos de abajo mandan) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | (vacío) |

**Todavía no pulses "Save and Deploy".** Antes, despliega **Environment variables (advanced)** y sigue con el paso 4.

## 4. Variables de entorno

Las variables `VITE_…` se meten en la web **al compilarla**. Si cambias una, hay que volver a publicar (paso 7) para que se note.

### Dónde se sacan los valores

En el panel de Supabase, abre el proyecto de **staging** → **Project Settings** → **API** (o **Data API** / **API Keys**):

- **Project URL** → es `VITE_SUPABASE_URL`.
- **Publishable key** (empieza por `sb_publishable_`) → es `VITE_SUPABASE_PUBLISHABLE_KEY`. **No copies la `secret` ni la `service_role`.**

### Qué variables poner

| Variable | Valor | ¿Cuándo? |
|---|---|---|
| `NODE_VERSION` | `24` | Ya |
| `VITE_APP_ENV` | `staging` | Ya |
| `VITE_SUPABASE_URL` | la Project URL de staging | Ya |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | la publishable key de staging | Ya |
| `VITE_PUBLIC_APP_URL` | `https://athlete-core.pages.dev` (la dirección que te dé el paso 6, sin `/` al final) | Después del primer despliegue (paso 6) |
| `VITE_SENTRY_DSN` | el DSN de Sentry | Cuando hagas la tarea P4-1 (Sentry) |

**Nunca pongas `VITE_ALLOW_WEB_WORKOUTS`.** Es solo para pruebas en el ordenador: deja registrar entrenos desde el navegador, y en la web publicada se tienen que registrar solo desde el móvil (D-116).

### Producción y vistas previas

Cloudflare tiene dos juegos de variables: **Production** (lo que se publica desde `main`) y **Preview** (las vistas previas de cada PR). Pon **las mismas variables en los dos** (salvo `VITE_PUBLIC_APP_URL`, que solo va en Production: en las vistas previas los enlaces de invitación usan la dirección desde la que se ve la app).

- En la pantalla de creación, las variables que pongas van a los dos.
- Después, se editan en el proyecto → **Settings** → **Variables and Secrets**, eligiendo arriba **Production** o **Preview**.

Ahora sí: pulsa **Save and Deploy**. La primera compilación tarda 2 o 3 minutos.

## 5. Avisar a Supabase de la nueva dirección

Sin esto, iniciar sesión funciona pero los enlaces de los emails (confirmar cuenta, recuperar contraseña) llevan a una dirección equivocada.

En el panel de Supabase, proyecto de **staging** → **Authentication** → **URL Configuration**:

1. **Site URL:** `https://athlete-core.pages.dev` (tu dirección de producción de Pages). Pulsa **Save**.
2. **Redirect URLs** → **Add URL**, y añade estas dos (cambia `athlete-core` si tu proyecto tiene otro nombre):
   - `https://athlete-core.pages.dev/**`
   - `https://*.athlete-core.pages.dev/**` (las vistas previas de cada PR)

   Deja las que ya hubiera (por ejemplo, las de `localhost`).

## 6. Comprobar que funciona

1. En Cloudflare, el proyecto → **Deployments**: la última fila debe decir **Success**. Pulsa **Visit** (o abre `https://athlete-core.pages.dev`).
2. Se ve la pantalla de entrada de ATHLETE CORE.
3. Inicia sesión con un coach de prueba de staging. Ve a **Clientes** y **recarga la página** (F5): tiene que volver a salir la lista, no un error 404.
4. Comprueba las cabeceras de seguridad: abre `https://securityheaders.com`, pega tu dirección y pulsa **Scan**. Deben salir en verde `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`. (`Content-Security-Policy` saldrá en rojo: es deuda conocida, D-fase4-13.)
5. Pon `VITE_PUBLIC_APP_URL` en **Production** (paso 4) y vuelve a publicar (paso 7). Después, en la app, crea un código de invitación: el enlace debe empezar por tu dirección `https://…pages.dev`.
6. Vistas previas: en el siguiente PR que se abra, Cloudflare dejará un comentario con una dirección del tipo `https://<algo>.athlete-core.pages.dev`. Ábrela: es la web con los cambios de ese PR.

## 7. Volver a publicar

- Cada fusión en `main` publica sola.
- Para forzarlo (por ejemplo, tras cambiar una variable): proyecto → **Deployments** → en la última fila, menú **⋯** → **Retry deployment**.
- Para volver a una versión anterior si algo se rompe: en **Deployments**, la fila de la versión buena → **⋯** → **Rollback to this deployment**.

## 8. Si algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| La compilación falla con un error de Node o "engine" | Falta `NODE_VERSION` | Añade `NODE_VERSION = 24` en los dos juegos de variables y vuelve a publicar |
| La compilación termina bien pero la web sale en blanco (en la consola del navegador, F12, pone "Invalid environment variables") | Falta `VITE_SUPABASE_URL` o `VITE_SUPABASE_PUBLISHABLE_KEY`, o están mal copiadas | Revisa el paso 4 (sin espacios ni comillas) y vuelve a publicar |
| Al recargar una página sale 404 | No se ha copiado `_redirects` | Mira en el registro de la compilación si sale un aviso sobre `_redirects`; pásaselo a Claude |
| Los emails de Supabase llevan a `localhost` | Falta el paso 5 | Revisa Site URL y Redirect URLs |
| Las vistas previas no aparecen en los PR | La aplicación de GitHub no tiene permiso | Cloudflare → proyecto → **Settings** → **Builds** → comprueba que "Preview deployments" está en **All non-Production branches** |

## Lo que viene después

- **Dominio propio (P4-3):** cuando lo compres, proyecto → **Custom domains** → **Set up a custom domain**. Luego cambia `VITE_PUBLIC_APP_URL`, la Site URL de Supabase (paso 5) y el dominio de envío de Resend.
- **Producción de Supabase:** cuando exista, las variables de **Production** pasan a ser las del proyecto de producción (`VITE_APP_ENV=production`); las de **Preview** siguen en staging.
