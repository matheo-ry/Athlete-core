# Guía: la app de iOS (propietario y agentes)

La app de iPhone es la misma web empaquetada con Capacitor, como la de Android (ARQUITECTURA §12, D-116, D-117). El proyecto nativo vive en `ios/` desde el PR 4.5a (D-fase4-14). En el equipo no hay Mac: **la compila GitHub** en una máquina macOS.

---

## Qué hace cada pieza

| Pieza | Para qué sirve |
|---|---|
| `@capacitor/ios` (en `package.json`) | La plataforma iOS de Capacitor, de la misma versión mayor (8) que `@capacitor/android`. |
| `capacitor.config.ts` | Identificador (`app.athletecore.mobile`, **provisional**, tarea P4-9), nombre (`ATHLETE CORE`) y carpeta de la web (`dist`). Lo comparten Android e iOS. |
| `ios/App/App.xcodeproj` | El proyecto de Xcode. Los plugins de Capacitor entran con el gestor de paquetes de Swift (`ios/App/CapApp-SPM/Package.swift`, lo escribe `npx cap sync`; no se edita a mano). No usa CocoaPods. |
| `ios/App/App/Info.plist` | Ajustes de la app: solo vertical (en iPad, vertical y a pantalla completa), `ITSAppUsesNonExemptEncryption = false` (solo usa el cifrado del sistema, HTTPS; así App Store Connect no pregunta por la exportación) y `arm64`. |
| `ios/App/App/PrivacyInfo.xcprivacy` | El manifiesto de privacidad que pide Apple. Declara lo mismo que la tabla de Apple de `privacidad-en-las-tiendas.md`: sin rastreo, todo para la función de la app. Si cambia esa tabla, cambia este archivo. |
| `ios/App/App/public`, `capacitor.config.json`, `config.xml` | Copias que hace `npx cap sync ios`. Están en `ios/.gitignore`: no se guardan en Git. |
| `ios/App/ExportOptions.plist` | Cómo se exporta la app para subirla (PR 4.5b). Sin Team ID: lo añade el workflow desde un secreto. |
| `.github/workflows/ios-testflight.yml` | Firma y sube la app a TestFlight. Solo a mano; ver "Subir a TestFlight". |
| `.github/workflows/ios.yml` | Compila la app para el simulador, sin firmar. Se lanza sola en los PR que tocan `ios/**`, `capacitor.config.ts` o `package.json`, y a mano desde Actions → "iOS" → Run workflow. Sirve para saber que el proyecto compila; **no da una app instalable**. |

### Zonas seguras, barra de estado y teclado

- **Zonas seguras:** en iPhone la vista web ocupa toda la pantalla (`viewport-fit=cover` en `index.html`) y `env(safe-area-inset-*)` da la muesca y la barra de inicio. `src/index.css` ya usa `env()` como respaldo de `--safe-area-inset-*` (que Capacitor solo pone en Android), así que no hace falta nada más.
- **Barra de estado:** la pone `core/native/native-shell.ts` con `SystemBars` de Capacitor, que funciona igual en iOS: texto claro u oscuro según el modo de la marca.
- **Teclado:** iOS desplaza la vista web para que el campo con el foco se vea. No se usa el plugin de teclado (no está entre las librerías aprobadas, D-fase4-14).

Cuando haya un iPhone de prueba (P4-6), comprueba estas tres cosas en la pantalla de entreno y en las de entrar; si algo falla, es un PR pequeño de `src/index.css` o de `core/native`.

---

## Trabajar con `ios/` desde Windows

1. Cambia la web o `capacitor.config.ts`.
2. `npm run build` y después `npx cap sync ios`. Funciona en Windows: copia la web y reescribe `Package.swift` con los plugins.
3. Guarda en Git lo que cambie dentro de `ios/` (por ejemplo `Package.swift` si añadiste un plugin).
4. Abre el PR: el workflow "iOS" compila y te dice si algo se rompió.

Lo que **no** se puede en Windows: abrir Xcode, el simulador o instalar en un iPhone. Para eso hace falta un Mac o el camino de TestFlight.

## Para instalarla en un iPhone hace falta la tarea P4-6

Compilar sin firmar no basta para un iPhone de verdad. Hace falta la tarea **P4-6** (cuenta de Apple Developer, la app creada en App Store Connect y la clave de API en los secretos de GitHub). Con eso, el workflow de TestFlight firma la app y la sube; los probadores la instalan con la app TestFlight. Los pasos están en "Subir a TestFlight".

## Subir a TestFlight

El workflow `.github/workflows/ios-testflight.yml` (PR 4.5b) compila la web contra **staging**, archiva la app con **firma automática** (Xcode crea el certificado y el perfil con la clave de API), la exporta con `ios/App/ExportOptions.plist` (`app-store-connect`, destino `upload`) y la sube a App Store Connect. El número de compilación es el número de ejecución del workflow (`github.run_number`), así que nunca se repite. La versión visible (`1.0`) está en `MARKETING_VERSION` del proyecto.

Solo se lanza a mano. Si falta un secreto o una variable, para en el primer paso y dice cuál falta, sin gastar minutos de compilación.

### Lo que tienes que hacer tú (tarea P4-6)

1. **Apple Developer Program** (99 USD al año): <https://developer.apple.com/programs/>. Como persona o como empresa (empresa pide número D-U-N-S).
2. **Crear la app en App Store Connect** (<https://appstoreconnect.apple.com> → Apps → +): plataforma iOS, nombre (`ATHLETE CORE` u otro, P4-9), idioma principal y el **identificador de paquete**. Primero regístralo en developer.apple.com → Certificates, IDs & Profiles → Identifiers. Hoy es `app.athletecore.mobile`, **provisional**: decide el definitivo (P4-9) antes de crear la app, porque luego no se puede cambiar.
3. **Clave de API:** App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → +. Rol **App Manager**. Descarga el `.p8` (solo se puede **una vez**) y guárdalo en tu gestor de contraseñas.
4. **Secretos y variables en GitHub:** el repositorio → Settings → Secrets and variables → Actions.

   | Nombre | Tipo | Dónde se consigue |
   |---|---|---|
   | `APP_STORE_CONNECT_KEY_ID` | Secreto | El "Key ID" de la clave del paso 3 (10 caracteres). |
   | `APP_STORE_CONNECT_ISSUER_ID` | Secreto | El "Issuer ID", encima de la lista de claves del paso 3 (un uuid). |
   | `APP_STORE_CONNECT_PRIVATE_KEY` | Secreto | El contenido entero del `.p8` del paso 3, desde `-----BEGIN PRIVATE KEY-----` hasta `-----END PRIVATE KEY-----`. Ábrelo con el Bloc de notas y copia todo. |
   | `APPLE_TEAM_ID` | Secreto | developer.apple.com → Account → Membership details → Team ID (10 caracteres). |
   | `VITE_SUPABASE_URL` | Variable | La URL del proyecto de **staging** de Supabase (la misma que en Cloudflare Pages). |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Variable | La clave publicable de **staging** (la misma que en Cloudflare Pages). Es pública, por eso va como variable. |
   | `VITE_PUBLIC_APP_URL` | Variable (opcional) | La dirección de la web, para los enlaces de invitación. |
   | `VITE_SENTRY_DSN` | Variable (opcional) | El DSN de Sentry (tarea P4-1). |

5. **Lanzarlo:** GitHub → Actions → "iOS TestFlight" → Run workflow → rama `main` → Run workflow. Tarda unos 15-25 minutos.
6. **Probadores:** cuando termine, Apple procesa la compilación (de minutos a una hora) y la ves en App Store Connect → tu app → TestFlight. La primera vez te pide la información de cumplimiento de exportación: la app ya dice que no usa cifrado propio (`ITSAppUsesNonExemptEncryption = false`), así que no debería preguntar. Añade probadores internos (hasta 100, de tu equipo en App Store Connect) o crea un grupo externo (hasta 10.000; la primera compilación pasa una revisión corta de Apple). Los probadores instalan la app **TestFlight** del App Store y aceptan la invitación.

### Si el workflow de TestFlight falla

| Síntoma | Qué hacer |
|---|---|
| "Falta el secreto …" o "Falta la variable …" | Créalo como dice el paso 4, con el nombre exacto. |
| "No profiles for 'app.athletecore.mobile' were found" o "No Accounts" | La clave no tiene rol App Manager, o el identificador no está registrado (paso 2). |
| "Invalid Bundle" o "The bundle version must be higher" | Ya hay una compilación con ese número. Vuelve a lanzar el workflow (el número sube solo). |
| "Missing Compliance" en TestFlight | Responde en App Store Connect que la app no usa cifrado propio. |

## Si algo falla

| Síntoma | Qué hacer |
|---|---|
| El workflow "iOS" falla en "Compilar la web" | Es un fallo de la web, no de iOS: `npm run check` en local. |
| Falla en `cap sync ios` | Suele ser un plugin sin soporte del gestor de paquetes de Swift. Mira el mensaje; se arregla en `package.json`, no en `ios/`. |
| Falla en "Compilar para el simulador" con un error de versión de Xcode o de Swift | La máquina de GitHub trae otra versión de Xcode. Mira el paso "Versión de Xcode" y compárala con lo que pide Capacitor 8. |
