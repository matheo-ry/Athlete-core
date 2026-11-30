# Enlaces que abren la app

Cómo abre la app instalada un enlace de invitación (D-051 y D-fase4-16). Lo escribió el PR 4.7.

## Hoy: el esquema propio `athletecore://`

- `athletecore://join?code=XXXX` abre la app en la pantalla de unirse con ese código.
- **Android:** `android/app/src/main/AndroidManifest.xml` tiene un `intent-filter` para el esquema `athletecore` y el host `join`.
- **iOS:** cuando exista `ios/` (PR 4.5a), hay que añadir a `ios/App/App/Info.plist`, dentro del `<dict>` principal:

  ```xml
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key>
      <string>app.athletecore.mobile</string>
      <key>CFBundleURLSchemes</key>
      <array>
        <string>athletecore</string>
      </array>
    </dict>
  </array>
  ```

  `CFBundleURLName` es el identificador de la app (P4-9). Después, `npx cap sync ios`.
- **La app** (`src/core/native/app-links.ts`) solo acepta las rutas de una lista (hoy, `/join` con un código de 6 a 10 letras o números). Lo demás se ignora y queda un aviso en el registro, sin la URL.
- **En la web de un Android,** `/join?code=XXXX` enseña "¿Tienes la app? Ábrela" con el enlace `athletecore://`. En el ordenador, en iPhone y dentro de la app no sale. Cuando se añada el bloque de iOS, hay que dejar que salga también en iPhone (`canOfferAppLink` en `src/core/native/app-links.ts`).

Probarlo en un Android con la app instalada (con `adb`):

```powershell
adb shell am start -a android.intent.action.VIEW -d "athletecore://join?code=IRONLAB1"
```

## Después: enlaces `https` verificados (PR 4.13)

Con dominio propio, un enlace `https://<dominio>/join?code=XXXX` puede abrir la app directamente (App Links en Android, Universal Links en iOS). La app ya acepta esos enlaces si el host coincide con `VITE_PUBLIC_APP_URL`. Faltan los dos archivos de verificación, que van en `public/.well-known/` y se publican en la web. Las plantillas están en esta carpeta, **no** en `public/`: con los huecos sin rellenar no deben publicarse.

| Archivo | Hueco | Qué es | Lo da |
|---|---|---|---|
| `assetlinks.json` | `__ANDROID_PACKAGE_NAME__` | Identificador de la app (hoy `app.athletecore.mobile`) | P4-9 |
| `assetlinks.json` | `__PLAY_APP_SIGNING_SHA256__` | Huella SHA-256 de la clave de firma de apps de Google Play | P4-5 (paso 7) |
| `apple-app-site-association` | `__APPLE_TEAM_ID__` | Team ID de la cuenta de Apple Developer | P4-6 |
| `apple-app-site-association` | `__IOS_BUNDLE_ID__` | Bundle ID de la app de iOS (hoy `app.athletecore.mobile`) | P4-9 |
| los dos | el dominio | Donde se publican: `https://<dominio>/.well-known/...` | P4-3 |

El 4.13 también tiene que añadir el `intent-filter` con `android:autoVerify="true"` para `https` y el dominio, la capacidad "Associated Domains" (`applinks:<dominio>`) en iOS, y servir `apple-app-site-association` con `Content-Type: application/json` (en Cloudflare Pages, con `public/_headers`).
