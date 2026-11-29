# Fichas de tienda (Google Play y App Store)

Textos listos para copiar en las fichas de **Google Play Console** y **App Store Connect**, en inglés y en español. Los rellena el propietario cuando tenga las cuentas (tareas P4-5 y P4-6 de `docs/PROMPTS.md` §8). Ningún agente publica nada (D-fase4-4).

- **Formularios de privacidad de las tiendas:** `docs/referencia/privacidad-en-las-tiendas.md`.
- **Subir la app:** `docs/referencia/guia-google-play.md` (PR 4.6) y `docs/referencia/guia-ios.md` (PR 4.5a y 4.5b).
- **Enlaces que piden las tiendas:** política de privacidad `<web>/legal/privacy` y página de borrado `<web>/legal/delete-account` (PR 4.8). `<web>` es la dirección de Cloudflare Pages (`docs/referencia/guia-cloudflare-pages.md`, PR 4.2) o el dominio cuando exista (P4-3).

> **Provisional hasta P4-9.** El nombre "ATHLETE CORE", el icono y el identificador `app.athletecore.mobile` los decide el propietario. Si cambia el nombre, cambia también en los títulos de abajo.

## 1. Límites de cada tienda

Los textos de abajo ya caben (comprobado contando caracteres al escribirlos, D-4.9-4). Si los cambias, vuelve a contar.

| Campo | Google Play | App Store |
|---|---|---|
| Nombre | 30 | 30 |
| Subtítulo | — | 30 |
| Descripción corta | 80 | — |
| Texto promocional | — | 170 (se cambia sin nueva versión) |
| Descripción larga | 4.000 | 4.000 |
| Palabras clave | — (salen de la descripción) | 100, separadas por comas sin espacios |

Reglas de las dos tiendas que afectan a estos textos:

- Nada de precios, "gratis", "la mejor" ni comparaciones con otras apps.
- La ficha de Apple no menciona Android ni Google Play (y al revés no hace falta).
- Las capturas solo con datos inventados del seed (AGENTS §4).

## 2. Nombre, subtítulo y descripción corta

| Campo | English | Español |
|---|---|---|
| Nombre (las dos tiendas) | ATHLETE CORE: Strength Coach | ATHLETE CORE: coach de fuerza |
| Subtítulo (App Store) | Strength training with a coach | Rutinas de fuerza con tu coach |
| Descripción corta (Google Play) | Your coach builds the program. You log every set, even with no signal. | Tu coach te prepara la rutina. Tú apuntas cada serie, aunque no haya cobertura. |

**Texto promocional (App Store):**

- **English:** Train with your coach's program, log every set in seconds and see your progress. Coaches: build programs once and follow every client from one place.
- **Español:** Entrena con la rutina de tu coach, apunta cada serie en segundos y mira tu progreso. Coaches: crea rutinas una vez y sigue a todos tus clientes desde un sitio.

## 3. Descripción larga

### English

```text
ATHLETE CORE connects strength coaches with their clients. The coach builds the program; the client trains with it and logs every set from the phone. The coach sees what was done, without spreadsheets or chat messages.

FOR CLIENTS
• Join your coach with the code they give you. The app shows your coach's brand.
• Your program for today, one exercise per screen: weight, reps and RIR or RPE, with what you did last time right below.
• Works with no signal: everything is saved on your phone and uploads by itself when you're back online.
• Rest timer that alerts you even with the screen off.
• Unilateral exercises, supersets, swap or skip an exercise, and notes for your coach.
• Your history, estimated 1RM, personal records and charts for every exercise.
• Streaks, levels and achievements to keep you going.
• Body weight and measurements, only if you choose to share them with your coach.

FOR COACHES
• A library of 120 exercises in English and Spanish, ready to edit or extend with your own.
• Programs with blocks, weeks and supersets. Copy and reuse them.
• Assign a program to each client and see their workouts, notes and alerts.
• Your logo and colors: your clients see your brand.
• Export a client's workouts to Excel.

YOUR DATA
• Each coach's data is isolated from every other coach's.
• Health data (body weight, measurements and notes) is only recorded with your explicit consent, and you can withdraw it at any time.
• Download your data or delete your account from inside the app.

Logging workouts is done in the mobile app. Everything else also works on the web.
```

### Español

```text
ATHLETE CORE une a los coaches de fuerza con sus clientes. El coach prepara la rutina; el cliente entrena con ella y apunta cada serie desde el móvil. El coach ve lo que se ha hecho, sin hojas de cálculo ni mensajes.

PARA CLIENTES
• Únete a tu coach con el código que te da. La app lleva la marca de tu coach.
• Tu rutina de hoy, un ejercicio por pantalla: peso, repeticiones y RIR o RPE, con lo que hiciste la vez anterior justo debajo.
• Funciona sin cobertura: todo se guarda en el móvil y se sube solo cuando vuelve la conexión.
• Cronómetro de descanso que avisa aunque la pantalla esté apagada.
• Ejercicios unilaterales, superseries, cambiar o saltar un ejercicio y notas para tu coach.
• Tu historial, RM estimado, récords y gráficas de cada ejercicio.
• Rachas, niveles y logros para no parar.
• Peso corporal y medidas, solo si decides compartirlos con tu coach.

PARA COACHES
• Una biblioteca de 120 ejercicios en inglés y en español, lista para editar o ampliar con los tuyos.
• Rutinas con bloques, semanas y superseries. Cópialas y reutilízalas.
• Asigna una rutina a cada cliente y mira sus entrenos, notas y avisos.
• Tu logo y tus colores: tus clientes ven tu marca.
• Exporta los entrenos de un cliente a Excel.

TUS DATOS
• Los datos de cada coach están aislados de los de cualquier otro coach.
• Los datos de salud (peso, medidas y notas) solo se guardan con tu permiso expreso, y puedes retirarlo cuando quieras.
• Descarga tus datos o borra tu cuenta desde la propia app.

Los entrenos se apuntan en la app del móvil. Todo lo demás funciona también en la web.
```

## 4. Palabras clave (App Store)

Una lista por idioma; cada una cabe en 100 caracteres. No repiten palabras del nombre ni del subtítulo (Apple ya las usa).

- **English:** `gym,workout,log,tracker,program,routine,personal trainer,lifting,powerlifting,1rm,sets,reps,rpe`
- **Español:** `gimnasio,entreno,rutina,registro,entrenador personal,pesas,musculación,powerlifting,series,rm,rpe`

## 5. Categoría y datos de contacto

| Campo | Google Play | App Store |
|---|---|---|
| Tipo | Aplicación | — |
| Categoría principal | Salud y bienestar (Health & Fitness) | Salud y forma física (Health & Fitness) |
| Categoría secundaria | — | Deportes (Sports) |
| Etiquetas (Google Play, hasta 5) | Entrenamiento de fuerza, Registro de entrenamientos, Gimnasio, Entrenador personal (las que ofrezca la consola más parecidas) | — |
| Email de contacto | El mismo que `VITE_SUPPORT_EMAIL` (PR 4.8) | El mismo, en "Support URL" va `<web>` |
| Política de privacidad | `<web>/legal/privacy` | `<web>/legal/privacy` |
| Web | `<web>` | "Marketing URL" (opcional): `<web>` |

Por qué esa categoría: D-4.9-2.

## 6. Clasificación por edades

La app no tiene violencia, sexo, lenguaje malsonante, drogas, apuestas, compras dentro de la app ni anuncios. Lo único que hay que declarar es que **dos usuarios intercambian contenido**: el coach escribe notas a su cliente y el cliente escribe notas del día que ve su coach (D-4.9-3). Las respuestas, tema a tema; el texto exacto de cada pregunta cambia con el tiempo, así que busca la que corresponda.

### Google Play (cuestionario IARC)

| Pregunta | Respuesta | Por qué |
|---|---|---|
| Categoría de la app | Utilidades, productividad, comunicación u otras (no es un juego) | Es una herramienta de entrenamiento |
| Violencia, miedo, sexo, lenguaje, drogas, alcohol, tabaco | No | No hay contenido de ese tipo |
| Apuestas o juegos de azar (también simulados) | No | No hay |
| ¿Los usuarios pueden interactuar o intercambiar contenido? | **Sí** | Notas del coach (`workout_exercises.coach_note`, `program_day_exercises`) y notas del día del cliente (`workout_exercises.day_note`), solo entre un coach y sus propios clientes |
| ¿Se comparte la ubicación del usuario con otros? | No | La app no pide ubicación (`public/_headers` la apaga en la web, PR 4.2) |
| ¿Se pueden comprar productos digitales? | No | No hay pagos (Fase 5) |
| ¿Contenido generado por usuarios sin moderar visible para desconocidos? | No | Solo lo ven el coach y su cliente; nadie más |

Resultado esperado: PEGI 3 / Everyone, con el aviso "Los usuarios interactúan".

**Público objetivo (Google Play → "Público objetivo y contenido"):** 18 años o más. Los términos exigen 16 o más (D-060) y la edad de los menores sigue pendiente del abogado (D-126); marcar "18+" deja la app fuera del programa de familias, que tiene reglas que no cumplimos. Cuando el abogado cierre la edad, se revisa (D-4.9-3).

### App Store (Age Rating)

| Tema | Respuesta |
|---|---|
| Violencia (de dibujos, realista, prolongada) | Ninguna |
| Contenido sexual o desnudez | Ninguno |
| Lenguaje malsonante o humor crudo | Ninguno |
| Alcohol, tabaco, drogas | Ninguno |
| Terror o miedo | Ninguno |
| Información médica o de tratamiento | Ninguna (la app guarda peso y medidas, pero no da consejos médicos) |
| Temas de salud o bienestar | Sí, si la pregunta existe: es una app de entrenamiento |
| Apuestas simuladas o con dinero | No |
| Concursos | No |
| Acceso libre a internet (navegador web) | No |
| Contenido generado por usuarios o mensajes entre usuarios | Sí: notas entre el coach y sus clientes, sin desconocidos |
| Publicidad | No |
| Controles parentales o verificación de edad | No |

Si Apple sube la edad por el intercambio de notas, se acepta lo que salga: no cambia nada de la app.

## 7. Capturas que hay que hacer

Siempre con los **usuarios inventados del seed** en staging (contraseña `password123`, `supabase/seed.sql`) y en **la app instalada** (el entreno no se abre en la web, D-116). Primero en inglés y luego lo mismo en español (Carla, `carla@example.com`, tiene la app en español).

| N.º | Quién entra | Pantalla | Qué debe verse |
|---|---|---|---|
| 1 | `ana@example.com` | Hoy (inicio del cliente) | La rutina del día con la marca de Iron Lab |
| 2 | `ana@example.com` | Entreno en marcha | Un ejercicio con peso, repeticiones, RIR y "la vez anterior" |
| 3 | `ana@example.com` | Cronómetro de descanso | La cuenta atrás entre series |
| 4 | `ana@example.com` | Progreso de un ejercicio | Gráfica, RM estimado y récords |
| 5 | `ana@example.com` | Logros | Racha, nivel y algún logro |
| 6 | `coach.iron@example.com` | Editor de rutinas | Una rutina con bloques y una superserie |
| 7 | `coach.iron@example.com` | Ficha de un cliente | Su actividad y sus últimos entrenos |
| 8 | `coach.iron@example.com` | Marca | Logo y colores propios |

Antes de hacerlas, hay que entrenar un par de veces con Ana en staging para que salgan datos en progreso y logros.

**Tamaños:**

| Tienda | Qué | Tamaño |
|---|---|---|
| Google Play | Capturas de teléfono | De 2 a 8; lado corto de al menos 1.080 px, proporción 9:16 |
| Google Play | Gráfico destacado (obligatorio) | 1.024 × 500 px, PNG o JPG |
| Google Play | Icono | 512 × 512 px, PNG (sale del icono de P4-9) |
| App Store | iPhone de 6,9" (obligatorio) | 1.320 × 2.868 px vertical; de 1 a 10 |
| App Store | iPad de 13" | Solo si el proyecto de iOS admite iPad (PR 4.5a); 2.064 × 2.752 px |

Un emulador o el simulador del tamaño correcto da las medidas exactas. Las medidas de las tiendas cambian: compruébalas en la consola el día que las subas.

## 8. Notas para la revisión de Apple (App Review Information)

La app no sirve de nada sin un coach y un código, así que Apple necesita cuentas de prueba. Van en **App Store Connect → la versión → App Review Information**, nunca en el repositorio de otra forma que esta (son datos inventados de staging, D-4.9-5).

- **Sign-in required:** sí.
- **Usuario:** `ana@example.com` · **Contraseña:** `password123` (cliente de Iron Lab).
- **Notas (copiar tal cual, en inglés):**

```text
ATHLETE CORE is used by strength coaches and their clients. A client joins a coach with an invite code, then logs workouts from the coach's program.

Demo accounts (invented data, test environment):
• Client: ana@example.com / password123 — already joined to the coach "Iron Lab". Open "Today" and tap "Start workout" to log sets.
• Coach: coach.iron@example.com / password123 — create or edit programs under "Programs" and see Ana under "Clients".

Workouts can only be logged in the mobile app; the rest also works on the web.

Account deletion: Account → "Delete my account" (asks for the password). Data download: Account → "Download my data".

Health data (body weight, measurements, daily notes) is only stored after the client gives explicit consent in the app, and can be withdrawn in Profile. The app does not use HealthKit and does not track users.

Sign in with Apple is not offered because the app has no third-party or social login: only email and password.
```

**Antes de enviar a revisión, comprueba:**

1. La compilación que se revisa apunta al mismo Supabase donde existen esas cuentas. Hoy, staging (P4-6 pone sus variables). Si un día se revisa contra producción, crea allí un coach y un cliente inventados con otras contraseñas y cambia estas notas.
2. Staging no está pausado (`supabase/README.md`, paso 6): una revisión contra un proyecto pausado se rechaza.
3. Ana tiene una rutina asignada para hoy y Iron Lab sigue con su código `IRONLAB1`.
4. Si llega el PR 4.12 (entrar con Google y Apple), quita la última frase de las notas.

Google Play pide lo mismo en **Contenido de la app → Acceso a la app**: "Todas o algunas funciones están restringidas", con las mismas dos cuentas e instrucciones.
