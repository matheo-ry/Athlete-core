# Guía: publicar la app de Android en Google Play (propietario)

Para subir la app a Google Play hace falta un **AAB firmado** (Android App Bundle), no el APK de pruebas de `android/README.md`. Esta guía va desde crear la clave de firma hasta la prueba cerrada. PR 4.6, decisiones D-fase4-15 y D-4.6-1 a D-4.6-4.

**Antes de empezar** necesitas:

- Lo del paso 1 de `android/README.md` (Android Studio instalado y abierto una vez) y `.env.staging.local`.
- La cuenta de Google Play Console (tarea **P4-5**).
- El identificador definitivo de la app (tarea **P4-9**). Hoy es `app.athletecore.mobile`, **provisional**. Una vez subido a Google Play no se puede cambiar: decide antes de la primera subida.

---

## Paso 1. Crear la clave de subida (una sola vez)

Google Play usa dos claves:

- **Clave de firma de la app:** la guarda Google ("Firma de apps de Google Play", activada por defecto en apps nuevas). Es la que firma lo que reciben los móviles.
- **Clave de subida (upload key):** la tuya. Firma el AAB que subes, para que Google sepa que viene de ti. **Esta es la que se crea aquí.** Si la pierdes, se puede pedir a Google que la cambie (Play Console → Integridad de la app); no se pierde la app.

1. Crea una carpeta **fuera del proyecto**, por ejemplo `C:\claves-athlete-core`. Nunca dentro de `C:\dev\athlete-core`.
2. Abre PowerShell y ejecuta (todo en una línea):

   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore C:\claves-athlete-core\upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Te pide una contraseña (dos veces) y unos datos (nombre, organización, país). Usa una contraseña larga y **apúntala en tu gestor de contraseñas** junto con el alias (`upload`).
4. Guarda también una **copia del archivo `upload.jks`** en tu gestor de contraseñas (como adjunto) o en otro sitio seguro fuera del ordenador.

Git no subiría el archivo aunque estuviera en el proyecto (`*.jks`, `*.keystore` y `keystore.properties` están en `.gitignore`), pero fuera del proyecto ni siquiera hay riesgo.

## Paso 2. Decirle al proyecto dónde está la clave

Dos formas; elige una.

**A. Archivo (cómodo).** Crea `android/keystore.properties` (está ignorado por Git) con:

```properties
ANDROID_KEYSTORE_PATH=C:/claves-athlete-core/upload.jks
ANDROID_KEYSTORE_PASSWORD=la-contraseña-del-paso-1
ANDROID_KEY_ALIAS=upload
ANDROID_KEY_PASSWORD=la-contraseña-del-paso-1
```

Escribe la ruta con `/`, no con `\`. Si `keytool` no te pidió una contraseña aparte para la clave, las dos contraseñas son la misma.

**B. Variables de entorno (sin dejar la contraseña en disco).** En la misma ventana de PowerShell donde vas a generar el AAB:

```powershell
$env:ANDROID_KEYSTORE_PATH = 'C:\claves-athlete-core\upload.jks'
```

```powershell
$env:ANDROID_KEYSTORE_PASSWORD = Read-Host 'Contraseña'
```

y lo mismo con `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. Se borran al cerrar la ventana. Si están las dos cosas, mandan las variables de entorno.

## Paso 3. Generar el AAB

1. **Sube la versión** en `package.json` (`"version"`) si ya subiste otra antes con el mismo número: Google Play rechaza dos subidas con el mismo número. El número interno (`versionCode`) se calcula solo: `mayor × 10000 + menor × 100 + parche` (0.1.0 → 100; 1.2.3 → 10203).
2. En la terminal, en la carpeta del proyecto:

   ```powershell
   npm run android:bundle
   ```

3. Si falta algo, para antes de compilar y dice qué (por ejemplo, qué variables de la firma faltan).
4. Al terminar dice **"Listo"** y dónde está: `build\athlete-core-<versión>.aab`.

La app apunta a **staging** mientras no exista el proyecto de producción de Supabase (D-4.6-2). Cuando exista y tengas `.env.production.local`: `npm run android:bundle -- --mode production`.

## Paso 4. Subirlo a prueba interna

1. En Play Console, **Crear app**: nombre, idioma, "App", "Gratis", y acepta las declaraciones.
2. Rellena lo que pide "Configura tu app" con `docs/referencia/` (ficha de tienda, seguridad de los datos, clasificación de contenido, PR 4.9). La política de privacidad es la página `/legal/privacy` de la web; el enlace para borrar la cuenta, `/legal/delete-account`.
3. **Pruebas → Prueba interna → Crear versión.** Deja activada la **Firma de apps de Google Play** y sube el `.aab`.
4. Añade una lista de probadores (emails de cuentas de Google; hasta 100) y comparte el enlace de participación. Llega en minutos, sin revisión.

## Paso 5. Prueba cerrada (obligatoria con cuenta personal)

Las cuentas de desarrollador **personales** creadas después de noviembre de 2023 no pueden publicar en producción hasta haber tenido una **prueba cerrada con al menos 12 probadores durante 14 días seguidos**. (Las cuentas de organización no tienen esta norma.)

1. **Pruebas → Prueba cerrada → Crear pista** (o usa "Alpha"), sube el mismo `.aab` (o uno con versión mayor) y añade la lista de probadores.
2. Que al menos 12 personas **acepten la invitación y se instalen la app**, y la mantengan 14 días. Los coaches piloto y sus clientes sirven.
3. Pasados los 14 días, Play Console deja **Solicitar acceso a producción**: pregunta cómo fue la prueba. Después ya se puede publicar.

## Paso 6. La huella SHA-256 (para el PR 4.13)

Los enlaces `https` que abren la app (App Links) y entrar con Google necesitan la huella de la **clave de firma de la app** (la de Google, no la tuya):

1. Play Console → tu app → **Integridad de la app** (o "Configuración → Integridad de la app") → **Firma de apps**.
2. Copia el **"Huella digital del certificado SHA-256"** de "Certificado de la clave de firma de apps".
3. Pásasela al agente del PR 4.13 (no es secreta). Para entrar con Google (P4-8) sirve la misma huella.

La huella de tu clave de subida sale con `keytool -list -v -keystore C:\claves-athlete-core\upload.jks -alias upload`; solo hace falta si pruebas un AAB instalado sin pasar por Google Play.

## Si algo falla

- **"Falta la firma de publicación":** el paso 2 no está hecho, o la ventana de PowerShell es otra (las variables de entorno solo viven en su ventana).
- **"ANDROID_KEYSTORE_PATH apunta a un archivo que no existe":** revisa la ruta del paso 2.
- **"Keystore was tampered with, or password was incorrect"** o **"Cannot recover key":** contraseña o alias equivocados.
- **"da un versionCode 0" o "no tiene el formato":** pon en `package.json` una versión `mayor.menor.parche`, como `0.1.0`.
- **Google Play dice "El código de versión ya se ha usado":** sube la versión en `package.json` (paso 3.1).
- **Google Play pide otro nivel de API:** cambia `targetSdkVersion` en `android/variables.gradle` (hoy, 36). Google lo sube cada año, en agosto.
- **Otro error:** copia el mensaje rojo de la terminal y pásaselo al agente.
