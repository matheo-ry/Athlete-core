# Privacidad en las tiendas

Respuestas para **"Seguridad de los datos"** (Google Play Console → Contenido de la app) y **"Privacidad de la app"** (App Store Connect → App Privacy). Las rellena el propietario (P4-5 y P4-6). Cada respuesta dice de qué tabla o servicio sale, para poder revisarla cuando cambie la app.

- **Fuente:** las tablas de `supabase/migrations/` en `main` a 2026-11-29 (hasta `20261117130000_progress_flag.sql`), Supabase Auth, Resend, Sentry (PR 4.1) y lo que guarda el móvil (`src/core/native`).
- **Textos legales que deben decir lo mismo:** `/legal/privacy` (PR 4.8). Si este archivo y la política no coinciden, gana lo que hace la app y se corrigen los dos.
- **Si cambia la app** (tabla nueva, columna con datos personales, servicio nuevo, entrar con Google o Apple en el PR 4.12), hay que revisar este archivo y volver a enviar los formularios. Lo dice D-4.9-6.

## 1. Qué guarda la app de verdad

| Dato | Dónde | De quién | ¿Obligatorio? | Para qué |
|---|---|---|---|---|
| Email y contraseña (cifrada) | `auth.users` (Supabase Auth) | Todos | Sí | Crear la cuenta y entrar |
| Nombre | `profiles.display_name` | Todos | Sí (D-040) | Que el coach sepa quién es cada cliente |
| Idioma, unidad de peso, versión y fecha de los términos aceptados | `profiles.locale`, `weight_unit`, `terms_version`, `terms_accepted_at` | Todos | Sí | Mostrar la app y demostrar qué se aceptó (D-060) |
| Identificador de usuario (uuid) | `auth.users.id` y en todas las tablas (`user_id`, `client_id`, `actor_id`) | Todos | Sí | Saber de quién es cada fila |
| Negocio: nombre, marca, logo, plan | `tenants.name`, `tenants.branding`, Storage `logos` | Coach | Sí el nombre; el logo es opcional | La marca que ven sus clientes |
| Pertenencia a cada negocio y su rol | `tenant_members` | Todos | Sí | Aislar los datos de cada coach |
| Registro de acciones | `audit_log` (`actor_id`, `action`, `meta`) | Todos | Sí, automático | Seguridad: quién se unió, quién dio de baja a quién (sin emails ni nombres) |
| Rutinas y notas del coach | `programs`, `program_blocks`, `program_days`, `program_day_exercises.note`, `program_sets`, `exercises` | Coach | Sí para usar la app | El servicio del coach |
| Entrenos: series, pesos, repeticiones, RIR o RPE, fechas | `workouts`, `workout_exercises`, `workout_sets` | Cliente | Sí para usar la app | Registrar y seguir el entrenamiento |
| Días faltados y su regla | `program_missed_days`, `program_missed_day_rules` | Cliente | Automático | El día saltado (D-3.12-1) |
| Set-up de cada ejercicio (altura del banco…) | `client_exercise_setups.setup` | Cliente | Opcional | Recordar cómo se coloca la máquina |
| **Notas del día** | `workout_exercises.day_note` | Cliente | Opcional, con consentimiento | Contar molestias o sensaciones al coach. **Dato de salud** (D-126) |
| **Peso corporal** | `body_weights` | Cliente | Opcional, con consentimiento | Seguimiento y total con lastre. **Dato de salud** |
| **Medidas corporales** | `body_measurements` | Cliente | Opcional, con consentimiento | Seguimiento. **Dato de salud** |
| Consentimiento de salud | `health_consents` | Cliente | Sí si quiere dar datos de salud | Demostrar el permiso y su retirada |
| Identificador del móvil | `workouts.open_device_id` y almacén del móvil (`src/core/native/device-id.ts`) | Cliente | Automático | Saber en qué móvil está abierto un entreno (D-124). Aleatorio, creado por la app; no es el de publicidad |
| Dirección IP | `private.rate_limit_hits.key`, se borra al día | Quien usa el código o comprueba un email | Automático | Frenar abusos (topes de intentos). No se usa para ubicar a nadie |
| Fallos de la app | Sentry (PR 4.1), solo si hay DSN | Todos | Automático | Arreglar errores. Sin usuario, sin negocio, sin emails (D-fase4-12) |

**Lo que no hay:** ubicación, contactos, fotos o vídeos del cliente, mensajes privados, historial de navegación, anuncios, analítica, identificador de publicidad, HealthKit ni Health Connect, pagos. La app no vende ni comparte datos con nadie.

**Proveedores que tratan datos por encargo** (no cuentan como "compartir" en ninguna de las dos tiendas, D-4.9-7): Supabase (base de datos y cuentas, UE, D-060), Resend (envía los emails con el código; recibe el email), Cloudflare (sirve la web; ve la IP de cada visita) y Sentry (fallos, región UE).

**Lo que queda en el móvil:** la cola de subida y los entrenos sin subir (D-118), la caché de consultas y el último espacio. No sale del teléfono salvo para subirse a Supabase, y se vacía al borrar la cuenta (PR 4.4b).

## 2. Google Play: Seguridad de los datos

### Preguntas generales

| Pregunta | Respuesta | Por qué |
|---|---|---|
| ¿La app recoge o comparte alguno de los tipos de datos obligatorios? | Sí | Ver la tabla de la sección 1 |
| ¿Todos los datos se cifran en tránsito? | Sí | Supabase, Resend, Cloudflare y Sentry solo aceptan HTTPS |
| ¿Los usuarios pueden pedir que se borren sus datos? | Sí: dentro de la app y en una web | "Borrar mi cuenta" (PR 4.4b, D-fase4-9) y `<web>/legal/delete-account` (PR 4.8) |
| Enlace para pedir el borrado de la cuenta | `<web>/legal/delete-account` | Google lo exige como página web (D-fase4-18) |
| ¿La app sigue la política de familias? | No aplica | Público 18+ (`fichas-de-tienda.md` §6) |
| ¿Revisión de seguridad independiente (MASA)? | No | No se ha hecho; es opcional |

### Tipos de datos

Para cada tipo: **Recogido = Sí**, **Compartido = No** (solo proveedores por encargo), **¿Se trata solo de forma efímera? = No**.

| Categoría de Google → tipo | ¿Obligatorio u opcional? | Finalidades | Sale de |
|---|---|---|---|
| Información personal → **Nombre** | Obligatorio | Funciones de la app, Gestión de la cuenta | `profiles.display_name` |
| Información personal → **Dirección de correo electrónico** | Obligatorio | Funciones de la app, Gestión de la cuenta, Comunicaciones del desarrollador (solo el código para entrar y recuperar la contraseña, D-039) | `auth.users.email`, Resend |
| Información personal → **ID de usuario** | Obligatorio | Funciones de la app, Gestión de la cuenta | `auth.users.id`, `user_id` en todas las tablas |
| Salud y forma física → **Información de salud** | **Opcional** | Funciones de la app | `body_weights`, `body_measurements`, `workout_exercises.day_note` (con `health_consents`, D-126) |
| Salud y forma física → **Información de forma física** | Obligatorio | Funciones de la app | `workouts`, `workout_exercises`, `workout_sets`, `program_missed_days`, `client_exercise_setups` |
| Fotos y vídeos → **Fotos** | Opcional (solo coach) | Funciones de la app, Personalización | Logo del negocio en Storage `logos` (`tenants.branding.logoPath`) |
| Actividad en la app → **Otro contenido generado por el usuario** | Obligatorio (coach) / opcional (cliente) | Funciones de la app | Rutinas y notas del coach (`programs` y tablas hijas, `exercises`), set-ups |
| Actividad en la app → **Interacciones con la app** | Obligatorio | Funciones de la app, Seguridad y prevención del fraude | `audit_log` (unirse, dar de baja, dejar a un coach) |
| Información y rendimiento de la app → **Registros de fallos** | Obligatorio (si Sentry está activo) | Analíticas (Google llama así a "arreglar fallos") | Sentry (PR 4.1) |
| Información y rendimiento de la app → **Diagnóstico** | Obligatorio (si Sentry está activo) | Analíticas | Sentry: navegador o versión del sistema, versión de la app |
| ID de dispositivo u otros → **ID de dispositivo u otros** | Obligatorio | Funciones de la app, Seguridad y prevención del fraude | `workouts.open_device_id` (D-124) y la IP de `private.rate_limit_hits` (D-4.9-8) |

**No marcar:** Ubicación, Información financiera, Mensajes (las notas no son un chat), Fotos del cliente, Audio, Archivos y documentos, Calendario, Contactos, Historial web, Apps instaladas.

**Si Sentry sigue apagado** (sin DSN, P4-1) al enviar el formulario: no marques "Registros de fallos" ni "Diagnóstico". Cuando se active, vuelve a enviarlo.

## 3. App Store: Privacidad de la app

Respuestas generales:

- **¿Recoges datos de esta app?** Sí.
- **¿Se usan para rastrear (tracking)?** **No** para todo. No hay anuncios, ni identificador de publicidad, ni datos cruzados con otras empresas. Por eso la app no pide permiso de rastreo (App Tracking Transparency).
- **Enlace a la política de privacidad:** `<web>/legal/privacy`.

Para cada tipo, Apple pregunta **finalidad**, si está **vinculado a la identidad** y si se usa **para rastrear**.

| Categoría de Apple → tipo | Finalidad | ¿Vinculado al usuario? | ¿Rastreo? | Sale de |
|---|---|---|---|---|
| Información de contacto → **Nombre** | Funcionalidad de la app | Sí | No | `profiles.display_name` |
| Información de contacto → **Dirección de correo electrónico** | Funcionalidad de la app | Sí | No | `auth.users.email`, Resend |
| Salud y forma física → **Salud** | Funcionalidad de la app | Sí | No | `body_weights`, `body_measurements`, `workout_exercises.day_note` |
| Salud y forma física → **Forma física** | Funcionalidad de la app | Sí | No | `workouts`, `workout_exercises`, `workout_sets` |
| Contenido del usuario → **Fotos o vídeos** | Funcionalidad de la app, Personalización del producto | Sí | No | Logo del coach (Storage `logos`) |
| Contenido del usuario → **Otro contenido del usuario** | Funcionalidad de la app | Sí | No | Rutinas, notas del coach, set-ups |
| Identificadores → **ID de usuario** | Funcionalidad de la app | Sí | No | `auth.users.id` |
| Identificadores → **ID de dispositivo** | Funcionalidad de la app | Sí | No | `workouts.open_device_id` |
| Datos de uso → **Interacción con el producto** | Funcionalidad de la app | Sí | No | `audit_log` |
| Diagnóstico → **Datos de fallos** | Funcionalidad de la app | **No** | No | Sentry, sin usuario (D-fase4-12) |
| Diagnóstico → **Otros datos de diagnóstico** | Funcionalidad de la app | **No** | No | Sentry |

**No marcar:** Ubicación, Información financiera, Información sensible (Apple la reserva para raza, religión, orientación…; la salud va en su categoría), Contactos, Historial de búsqueda o navegación, Compras, Audio, Datos de juego, Publicidad.

**Igual que en Google:** si Sentry está apagado, no marques "Diagnóstico".

**El manifiesto de privacidad** (`ios/App/App/PrivacyInfo.xcprivacy`, PR 4.5a) debe declarar los mismos tipos que esta tabla. Si el PR 4.5a se queda corto (por ejemplo, sin "Otro contenido del usuario" o "ID de dispositivo"), se anota como arreglo para un PR pequeño de `ios/`.

## 4. Preguntas que pueden salir

| Pregunta | Respuesta |
|---|---|
| ¿Por qué "Salud" es opcional en Google y no en Apple? | Apple no pregunta si es opcional. En Google sí: sin consentimiento se entrena igual (D-126) |
| ¿La IP no es "Ubicación aproximada"? | No mientras no se use para ubicar a nadie. Se guarda un día para los topes de intentos y se borra (`private.record_hit`) |
| ¿Por qué "ID de dispositivo" si es aleatorio? | Es un identificador que la app crea y guarda en el móvil y que llega a la base de datos. Ante la duda, se declara (D-4.9-8) |
| ¿Y lo que ve el coach de sus clientes? | No es "compartir": el coach es el responsable de esos datos y ATHLETE CORE los trata por su encargo (D-060, D-126). Así lo dirá `coach-terms` (PR 4.8) |
| ¿Cuánto tiempo se guarda? | Mientras la cuenta exista. Al borrar la cuenta se borra todo lo de la persona (D-fase4-9); el coach puede borrar antes los de un cliente dado de baja (D-fase4-8). El `audit_log` queda sin datos personales, solo uuids |
