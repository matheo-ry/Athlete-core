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

Compilar sin firmar no basta para un iPhone de verdad. Hace falta la tarea **P4-6** (cuenta de Apple Developer, la app creada en App Store Connect y la clave de API en los secretos de GitHub). Con eso, el workflow de TestFlight (PR 4.5b) firma la app y la sube; los probadores la instalan con la app TestFlight.

## Si algo falla

| Síntoma | Qué hacer |
|---|---|
| El workflow "iOS" falla en "Compilar la web" | Es un fallo de la web, no de iOS: `npm run check` en local. |
| Falla en `cap sync ios` | Suele ser un plugin sin soporte del gestor de paquetes de Swift. Mira el mensaje; se arregla en `package.json`, no en `ios/`. |
| Falla en "Compilar para el simulador" con un error de versión de Xcode o de Swift | La máquina de GitHub trae otra versión de Xcode. Mira el paso "Versión de Xcode" y compárala con lo que pide Capacitor 8. |
