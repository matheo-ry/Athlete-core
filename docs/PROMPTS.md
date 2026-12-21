# PROMPTS

Plantillas para pedir trabajo a los agentes de IA. Copia, rellena los huecos entre corchetes y pega.

El prompt de la Fase 0 está en `EMPEZAR-AQUI.md`.

---

## 0. Empezar y cerrar un chat

**Regla:** un chat nuevo por cada tarea (= una rama = un PR). En el mismo chat solo se sigue mientras se trabaja en esa misma tarea, por ejemplo para corregir lo que salió en la revisión.

### Al abrir un chat nuevo

Pega esto y, debajo, la tarea (con la plantilla §1, §2 o §3):

```
Chat nuevo. Antes de nada lee CONTEXTO.md y AGENTS.md, lista docs/cambios,
y mira git log -15 y gh pr list. Lee los documentos que indica AGENTS.md
§2 si la tarea los necesita. Antes de decidir algo, busca también en
docs/cambios. Resúmeme en 3 líneas en qué punto está el proyecto y luego
empieza con esta tarea:

[pega aquí la tarea]
```

Si aún no tienes la tarea clara, pega solo las 3 primeras líneas y pregúntale qué toca según `docs/ESTADO.md`.

### Al abrir un chat de Gemini

Pega esto encima de la cabecera anterior:

```
Eres Gemini. Programas los PR que docs/PROMPTS.md §7 te asigna en la
columna "Quién" (D-142, D-144). Decides con criterio propio lo de tu PR
(pantallas, nombres, estructura, casos no previstos) y puedes tocar
cualquier carpeta, escribir migraciones y añadir librerías. Antes lee
docs/DECISIONES.md: si tu idea contradice una decisión, no la cambies:
propónla en el PR con el porqué. Lo que decidas, como D-xxx "(Gemini)".
Pregunta solo lo irreversible (regla de oro 13). Lee antes
docs/GUIA-GIT.md §14 (trampas de Windows) y §15 (chats en paralelo).
Tus decisiones nuevas van como D-<tarea>-<n> "(Gemini)" en tu archivo de
docs/cambios (D-153), no en DECISIONES.md.
```

### Antes de cerrar un chat

```
Antes de cerrar este chat comprueba que:
1. Existe docs/cambios/<tarea>-<nombre>.md con fecha, qué cambió,
   decisiones D-<tarea>-<n>, qué debe saber el siguiente y deuda.
   No has tocado CONTEXTO.md, docs/ESTADO.md, docs/DECISIONES.md ni
   las marcas "hecho" de PROMPTS §7 (D-153).
2. git status está limpio y todo está subido.
Si falta algo, hazlo en esta misma rama con un commit. Después dime en
3 líneas qué queda pendiente para el próximo chat.
```

### Chat de fusión (Haiku 5.5)

Chat aparte, con Haiku 5.5, que solo fusiona PR de Claude. Pega esto tal cual, cambiando `N` por el número del PR:

```
Tu único trabajo es fusionar el PR que te indico. Ya está aprobado. No
leas documentos ni código, y no hagas nada más.

1. Comprueba el PR:
   gh pr view N --json state,isDraft,mergeable,baseRefName,title
   gh pr checks N
   Solo sigues si: state es OPEN, isDraft es false, mergeable es
   MERGEABLE, baseRefName es main, y todas las comprobaciones están en
   pass o skipping.
2. Fusiona:
   gh pr merge N --squash --delete-branch
3. Confirma:
   gh pr view N --json state,mergedAt
   Si state es MERGED, está hecho, aunque haya salido un aviso sobre
   borrar la rama local.
4. Lista lo que sigue abierto:
   gh pr list --state open --json number,title

Si falla cualquier condición o comando, PARA y dime qué ha salido. No
intentes arreglarlo.

Prohibido: editar archivos, hacer commits, integrar main, resolver
conflictos, relanzar el CI, usar --admin o --force, y tocar otro PR.

Responde en 2 líneas: si se fusionó y qué PR quedan abiertos, que
tendrán que integrar main.
```

Si el PR toca algo crítico de D-148, pon en el prompt el OK del propietario antes de fusionar; si no está, el chat para y pregunta.

### Pruebas manuales en la Fase 3

En la Fase 3 el propietario no prueba la app PR a PR. Al cerrar la fase se hace una prueba completa y una lista de cambios. Los agentes no le piden pruebas manuales: basta con los tests (unitarios, pgTAP y de flujos completos).

### Revisión cruzada

En la Fase 3 (D-142, D-144, D-148), Claude revisa cada PR de Gemini antes de fusionarlo, con la plantilla §4, y deja un comentario que empieza por `VISTO BUENO DE CLAUDE` o `CAMBIOS PEDIDOS POR CLAUDE`. Con el visto bueno y el CI en verde, Gemini fusiona él mismo. Claude fusiona sus propios PR con el CI en verde; la revisión de Gemini a los de Claude es opcional y puede ir después. Cada uno en su chat y su worktree (GUIA-GIT §15). Nunca dos agentes escribiendo a la vez en la misma rama.

### Cuándo hace falta el propietario (D-148)

Solo en lo crítico: producción, borrar datos o cambios destructivos del esquema, relajar RLS o permisos que ya existen, pagos y secretos, historial de Git, las reglas de oro y cambiar una decisión suya. Su OK tiene que venir escrito en el prompt ("tienes mi OK para …"). Si no está, el agente sigue con lo demás, lo deja como pregunta en el PR y no fusiona. Todo lo demás se fusiona sin esperarle.

### Chat revisor de Claude

```
Eres el revisor de los PR de Gemini. Solo lees y comentas: no cambias
código, no haces commits y no fusionas. Lee una vez AGENTS.md,
docs/DECISIONES.md desde D-115 y docs/cambios.
Cuando te diga "revisa el PR N": gh pr view N, gh pr diff N y
gh pr checks N (no ejecutes npm run check: lo hace el CI). Revisa con
la plantilla §4: reglas de oro, RLS y permisos si toca supabase/, lo
crítico de D-148, colores fijos, textos sin i18n, any, catch vacíos,
que respete las D-xxx, que exista su archivo docs/cambios/<tarea>-<nombre>.md
con sus decisiones nuevas (si falta, son cambios pedidos) y que no
toque CONTEXTO.md, ESTADO.md ni DECISIONES.md. Deja UN
comentario (gh pr comment N) que empiece por "VISTO BUENO DE CLAUDE" o
"CAMBIOS PEDIDOS POR CLAUDE", con la lista corta de arreglos (archivo,
qué falla, cómo) y lo menor en "Opcional". Si el PR hace algo crítico
de D-148 sin el OK escrito del propietario, son cambios pedidos.
Dime el resultado en 2 líneas.
```

### Final de cada prompt de Gemini

```
Al terminar, push y PR abierto, y espera la revisión de Claude. Si su
último comentario empieza por "CAMBIOS PEDIDOS POR CLAUDE", arréglalo
en la misma rama y avísame. Si empieza por "VISTO BUENO DE CLAUDE" y
el CI está en verde, integra main si va detrás, fusiona con squash y
borra la rama (D-148).
```

---

## 1. Plantilla para cualquier tarea

```
Lee AGENTS.md y docs/ESTADO.md antes de empezar. Sigue docs/GUIA-GIT.md.

TAREA: [qué hay que conseguir, en una o dos frases]
MÓDULO: [carpeta de src/modules/ afectada, o "core" si aplica]
RAMA: [tipo/descripcion-corta]

QUÉ DEBE PASAR AL TERMINAR (criterios de aceptación):
1. [Como coach, puedo …]
2. [Como cliente, veo …]
3. [Caso límite: si no hay datos, se muestra …]

FUERA DE ALCANCE (no lo hagas):
- [lo que no quiero que toque]

Si te falta algo importante para empezar, pregúntamelo todo junto ahora.
Si no, trabaja de forma autónoma hasta terminar, con commits pequeños.
Termina como indica AGENTS.md §8: npm run check en verde, archivo de docs/cambios
añadido, git status limpio, PR abierto y un resumen con cómo probarlo.
```

Consejos:

- Una tarea = un PR de unas 300 líneas como máximo. Si es más grande, divídela antes de pedirla.
- Los criterios de aceptación son lo más importante del prompt. Escríbelos como cosas que se puedan comprobar mirando la app.
- Toda tarea debe salir de algo que haya pedido un coach o de una fase de `docs/ESTADO.md`.

---

## 2. Arreglar un fallo

```
Lee AGENTS.md. Sigue docs/GUIA-GIT.md.

FALLO: [qué pasa]
CÓMO REPRODUCIRLO: [pasos exactos, con qué perfil y en qué pantalla]
QUÉ DEBERÍA PASAR: [comportamiento correcto]
RAMA: fix/[descripcion-corta]

Primero escribe un test que falle por culpa de este fallo. Después arréglalo
con el cambio más pequeño posible. No toques nada que no tenga que ver.
Explícame la causa en dos frases.
```

---

## 3. Crear un módulo nuevo

```
Lee AGENTS.md, docs/ARQUITECTURA.md (§5, §6, §8 y §15) y docs/ESTADO.md.

TAREA: crear el módulo [nombre] — [qué función aporta].
RAMA: feat/modulo-[nombre]

Antes de programar, entrégame un diseño corto y espera mi OK:
1. Pantallas del coach y pantallas del cliente (lista con una línea cada una).
2. Tablas nuevas, con sus columnas y quién puede leer y escribir cada una.
3. De qué otros módulos depende (ARQUITECTURA §6).
4. En cuántos PR lo dividirías y en qué orden.

Después del OK, sigue ARQUITECTURA §15, empezando por el primer PR.
```

---

## 4. Revisar un Pull Request

Sirve para revisar el trabajo del colaborador o de otro agente antes de aprobarlo.

```
Revisa el Pull Request [número o enlace] contra AGENTS.md y docs/ARQUITECTURA.md.
No cambies código: solo revisa.

Dime, por orden de gravedad:
1. Seguridad: tablas sin tenant_id, sin RLS o sin test de aislamiento; secretos;
   uso de la clave service_role; permisos que solo se comprueban en la pantalla.
2. Reglas rotas: fronteras entre módulos, textos sin i18n, código para un
   cliente concreto, dependencias nuevas sin anotar, trampas con tests o lint.
3. Fallos probables: casos límite, estados de carga, vacío y error.
4. Cosas que sobran: cambios que no pedía la tarea.

Para cada punto: archivo, línea, por qué es un problema y cómo arreglarlo.
Acaba con un veredicto: "listo para fusionar", "cambios pequeños" o "rehacer".
```

---

## 5. Fase 1 — Cuentas, negocio del coach y unirse con código

Es una fase grande: va en varios PR. Pídelos de uno en uno.

Antes de empezar cada PR: abre **Docker Desktop** y déjalo abierto, porque Supabase local lo necesita.

### PR 1.1 — Base de datos

```
Lee AGENTS.md, docs/ARQUITECTURA.md §8 y §9, docs/GUIA-GIT.md §9 y
docs/referencia/ (los tres archivos).

TAREA: poner en marcha la base de datos del proyecto.
RAMA: db/esquema-base

1. Configura Supabase local y los comandos db:start, db:stop, db:reset,
   db:test y db:types de ARQUITECTURA §13.
2. Convierte docs/referencia/esquema-base.sql en la primera migración.
   Valora activar el bloque OPCIONAL de privilegios por defecto y demuestra
   con un test que una tabla nueva sin "grant" no es accesible.
3. Convierte los casos de docs/referencia/pruebas-aislamiento.sql en tests
   pgTAP dentro de supabase/tests/. Deben pasar todos.
   No incluyas las tablas de ejemplo de plantilla-tabla-negocio.sql.
4. Crea supabase/seed.sql con datos inventados: 2 coaches y 5 clientes.
5. Genera los tipos en src/core/supabase/database.types.ts.
6. Añade al CI: base de datos local, migraciones, tests y la comprobación
   de que ninguna tabla pública está sin RLS.

El catálogo de flags (tabla features) empieza vacío: el flag de cada
módulo se añade cuando se crea ese módulo (ARQUITECTURA §15).
No crees pantallas en este PR.
```

### Los PR de la Fase 1, del 1.2 al 1.17

El diseño está decidido en `docs/DECISIONES.md` (D-036 a D-064; D-065 a D-067 lo ajustan al implementarlo). Se piden **en este orden y de uno en uno**: cada PR sale de `main` con el anterior ya fusionado o, si el anterior aún no se ha fusionado, de su rama, con el PR apilado encima (D-064).

| PR | Qué hace | Rama |
|---|---|---|
| 1.2 | Base de datos: cuentas y emails | `db/cuentas-y-emails` |
| 1.3 | Sesión y login con contraseña | `feat/sesion-y-login` |
| 1.4 | Tenant y rol reales, y guardas de ruta | `feat/tenancy-real` |
| 1.5 | Flags reales | `feat/flags-reales` |
| 1.6 | Recuperar la contraseña y entrar con un código por email | `feat/recuperar-y-codigo` |
| 1.7 | Registro y verificación del email | `feat/registro` |
| 1.8 | Base de datos: invitaciones, bajas y negocio | `db/invitaciones-y-bajas` |
| 1.9 | Primera pantalla y unirse con código | `feat/unirse-con-codigo` |
| 1.10 | Módulo `clients`: lista y código de invitación | `feat/modulo-clients` |
| 1.11 | Dar de baja y reactivar a un cliente | `feat/baja-de-clientes` |
| 1.12 | Crear negocio y primeros pasos del coach | `feat/crear-negocio` |
| 1.13 | Perfil y cuenta | `feat/perfil` |
| 1.14 | Selector de espacio y "Mis espacios" | `feat/selector-de-espacio` |
| 1.15 | Marca: nombre, colores y modo | `feat/marca-del-coach` |
| 1.16 | Marca: logo | `feat/logo-del-coach` |
| 1.17 | Staging y emails reales | `chore/staging` |

Cómo pedir uno: abre con la cabecera de §0 y pega debajo el bloque del PR. Todos los bloques dan por hecho esto:

- Se termina como indica AGENTS.md §8. Cada PR ronda las 300 líneas; si se pasa, el agente lo dice antes de seguir y propone cómo partirlo.
- Los PR que tocan `supabase/`, `src/core/` o la configuración de la raíz lo hacen porque la tarea lo pide: se indica en el apartado "Zonas protegidas" del PR.
- Textos en inglés y en español, y las pantallas probadas en ancho de móvil y de escritorio.
- Todo formulario cumple D-061: sin conexión, error inesperado y botón desactivado mientras envía.

Para comprobar los criterios en tu ordenador:

- `npm run db:start`, `npm run db:reset` y `npm run dev`.
- Usuarios inventados, todos con la contraseña `password123`: `coach.iron@example.com` (Iron Lab, código `IRONLAB1`), `coach.norte@example.com` (Norte Strength, código `NORTE001`), y los clientes `ana@`, `bruno@`, `carla@` (Iron Lab), `diego@` y `elena@example.com` (Norte Strength).
- Los emails no salen de tu ordenador: se ven en `http://127.0.0.1:54324`. La base de datos se ve en `http://127.0.0.1:54323` (Studio).

### PR 1.2 — Base de datos: cuentas y emails

```
TAREA: preparar la base de datos y la configuración de cuentas para
entrar, registrarse y recibir los emails con código.
RAMA: db/cuentas-y-emails
DECISIONES: D-038 a D-046, D-052, D-058 y D-060.

INCLUYE:
1. supabase/config.toml: confirmar el email es obligatorio; contraseña
   de 8 caracteres como mínimo; código de 6 dígitos que caduca a los
   15 minutos; 60 segundos entre un envío y el siguiente; pedir la
   contraseña actual para cambiarla (salvo si se entró con un código);
   aviso por email al cambiar la contraseña; la dirección de la app
   local bien puesta. NO se activa el cierre de sesión por inactividad
   de Supabase: lo hace la app en el PR 1.3 (D-045 y D-063).
2. Las 4 plantillas de email en supabase/templates/, cada una en inglés
   y en español según el idioma guardado en los datos de la cuenta
   (user_metadata.locale, D-044). Solo llevan el código: ningún
   enlace. Textos, más abajo. Si el asunto no puede cambiar según el
   idioma, se usa el asunto bilingüe de D-044.
3. Una migración nueva (la primera no se edita):
   - Al crearse un usuario, su perfil toma de los datos del registro el
     nombre, el idioma, la unidad de peso, la fecha y la versión de los
     términos aceptados (columnas nuevas en profiles para estas dos).
   - Una función, que se puede llamar sin sesión, que dice si un email
     no tiene cuenta, la tiene sin confirmar o la tiene confirmada.
     Lleva el tope de D-052 (20 comprobaciones en 10 minutos por
     dirección IP). No devuelve ningún otro dato.
4. Tests pgTAP de lo anterior, incluido el tope.
5. Tipos regenerados.

NO INCLUYE: pantallas; cambios en invitaciones y miembros (PR 1.8);
envío real de emails (PR 1.17).

TEXTOS DE LOS EMAILS (el asunto empieza por el código):
- Confirmar la cuenta. Asunto: "{código} es tu código de ATHLETE CORE".
  Cuerpo: "Hola, {nombre}: tu código para confirmar tu email es
  {código}. Caduca en 15 minutos. Si no has creado una cuenta en
  ATHLETE CORE, ignora este email."
- Código para entrar. Mismo asunto. Cuerpo: "Tu código para entrar es
  {código}. Caduca en 15 minutos. Si no lo has pedido, ignora este
  email: nadie puede entrar sin él."
- Cambiar la contraseña. Mismo asunto. Cuerpo: "Tu código para cambiar
  la contraseña es {código}. Caduca en 15 minutos. Si no lo has pedido,
  ignora este email: tu contraseña no cambia."
- Aviso. Asunto: "Tu contraseña de ATHLETE CORE se ha cambiado".
  Cuerpo: "La contraseña de tu cuenta se acaba de cambiar. Si no has
  sido tú, abre la app, pulsa 'He olvidado mi contraseña' y pon una
  nueva."
En inglés, la traducción directa de cada uno.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio, la tabla profiles muestra los 7 usuarios del seed con su
   nombre, igual que antes.
3. La descripción del PR trae una captura de cada uno de los 4 emails,
   en español y en inglés, tomada de la bandeja local. Ninguno lleva
   enlaces y todos dicen ATHLETE CORE.
4. La app arranca y se ve igual que antes de este PR.
```

### PR 1.3 — Sesión y login con contraseña

```
TAREA: que se pueda entrar con email y contraseña, y cerrar sesión.
RAMA: feat/sesion-y-login
DECISIONES: D-025, D-041, D-043, D-045 y D-061.

INCLUYE:
1. Las dos variables de Supabase pasan a ser obligatorias y el cliente
   queda tipado con los tipos generados (D-025).
2. core/auth: la sesión (se mantiene al recargar y al cerrar la app),
   entrar con contraseña y cerrar sesión.
3. Pantalla /login: email, contraseña con botón de mostrar y "Entrar".
4. Mensajes de D-043 al entrar: "No hay ninguna cuenta con este email",
   "La contraseña no es correcta", cuenta sin confirmar y "Demasiados
   intentos". Aquí solo el mensaje: los botones resaltados llegan con
   sus pantallas (PR 1.6 y 1.7).
5. Guarda mínima: sin sesión, /coach y /client llevan a /login; con
   sesión, /login lleva al inicio. Después de entrar se vuelve a la
   pantalla que se había pedido.
6. Un botón provisional "Cerrar sesión" en la cabecera de las dos
   zonas (pasa al perfil en el PR 1.13).
7. Sesión caducada: aviso y vuelta a /login (D-061).
8. Los 30 días sin uso de D-045: la app guarda en el dispositivo la
   última vez que se abrió y, si han pasado más de 30 días, cierra la
   sesión al arrancar. Con test unitario.
9. Test de extremo a extremo: entrar y cerrar sesión con un usuario
   del seed.
10. La franja fija "Sin conexión" de D-061, en todas las pantallas.

NO INCLUYE: registro, verificación ni recuperar contraseña; el tenant
real (después de entrar, la app sigue enseñando el coach de ejemplo de
la Fase 0: lo arregla el PR 1.4); la primera pantalla /start.

CRITERIOS DE ACEPTACIÓN:
1. Sin sesión, abrir /coach o /client lleva a /login.
2. Con ana@example.com y password123 entro. Si recargo la página,
   sigo dentro.
3. Con una contraseña mala veo "La contraseña no es correcta". Con un
   email inventado veo "No hay ninguna cuenta con este email". En los
   dos casos sigo en la misma pantalla y no se borra el email.
4. "Cerrar sesión" me devuelve a /login, y /client ya no se abre.
5. Con la base de datos parada (npm run db:stop), "Entrar" muestra
   "No hay conexión. Inténtalo de nuevo".
6. La pantalla se ve bien en inglés y en español, y en un móvil.
7. El PR explica en "Cómo probarlo" qué test demuestra que, pasados
   31 días sin abrir la app, hay que volver a entrar.
```

### PR 1.4 — Tenant y rol reales, y guardas de ruta

```
TAREA: que la app use el coach, el rol y la marca reales del usuario
que ha entrado, en lugar de los datos de ejemplo de la Fase 0.
RAMA: feat/tenancy-real
DECISIONES: D-030, D-048, D-056 y D-061.

INCLUYE:
1. core/tenancy lee de la base de datos los espacios del usuario
   (negocio, rol, estado y marca). Quien usa useTenancy() no cambia.
2. Se borran sample-tenancy.ts, sus tests y el selector de perfil de
   la barra de desarrollo.
3. La marca del espacio activo se aplica al tema.
4. "/" reparte según la tabla de D-056. Con varios espacios, por ahora
   se entra en el de coach si existe y, si no, en el más antiguo (el
   selector llega en el PR 1.14). Sin ningún espacio, /welcome.
5. Guardas de D-056 para /coach y /client.
6. /welcome se queda como está, con un botón "Cerrar sesión".
7. Tests unitarios de la lógica "adónde va cada uno".

NO INCLUYE: flags reales (PR 1.5); selector (PR 1.14); unirse con
código (PR 1.9); crear negocio (PR 1.12).

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com entra en /coach y ve Iron Lab en rojo y con
   fondo oscuro.
2. coach.norte@example.com entra en /coach y ve Norte Strength en
   verde azulado y con fondo claro.
3. ana@example.com entra en /client con la marca de Iron Lab. Si
   escribe /coach en la barra de direcciones, vuelve a /client.
4. diego@example.com entra en /client con la marca de Norte Strength.
5. Ya no aparece el selector de perfil de desarrollo.
```

### PR 1.5 — Flags reales

```
TAREA: que las funciones activas de cada coach salgan de la base de
datos en lugar de los datos de ejemplo.
RAMA: feat/flags-reales
DECISIONES: D-019 y D-030.

INCLUYE:
1. core/flags lee la vista tenant_effective_features del espacio
   activo. Quien usa useFeature() y <FeatureGate> no cambia.
2. Se borra sample-flags.ts.
3. El módulo de ejemplo (_template) sigue viéndose solo en desarrollo,
   sin necesitar un flag en la base de datos.
4. Tests: un flag apagado desmonta las rutas y el menú de su módulo.

NO INCLUYE: flags nuevos (el de clients llega en el PR 1.10); que el
coach apague funciones desde sus ajustes.

CRITERIOS DE ACEPTACIÓN:
1. Entrando como coach y como cliente, la app se ve igual que antes
   de este PR.
2. npm run check termina en verde y el PR explica en "Cómo probarlo"
   qué test demuestra que un flag apagado esconde su módulo.
```

### PR 1.6 — Recuperar la contraseña y entrar con un código por email

```
TAREA: que quien ya tiene cuenta pueda recuperar su contraseña y
entrar sin ella, con un código de 6 dígitos que llega por email.
RAMA: feat/recuperar-y-codigo
DECISIONES: D-039, D-042, D-043, D-044, D-052 y D-061.

INCLUYE:
1. Un campo para el código de 6 dígitos: admite pegar el código entero
   y abre el teclado numérico en el móvil.
2. /reset-password: email, código y contraseña nueva. Al guardarla, el
   usuario queda dentro y la app cierra sus sesiones en los demás
   dispositivos.
3. "Entrar con un código por email", desde /login: email, código y
   dentro.
4. En /login: los enlaces a las dos cosas. El mensaje de contraseña
   equivocada resalta el botón "He olvidado mi contraseña".
5. Email sin cuenta: el mensaje de D-043, y no se envía ningún email
   (el botón "Crear cuenta" llega en el PR 1.7).
6. "Enviar otro código" se activa a los 60 segundos, con cuenta atrás.
   Código equivocado o caducado, y "Demasiados intentos".

NO INCLUYE: registro (PR 1.7); cambiar la contraseña desde el perfil
(PR 1.13).

CRITERIOS DE ACEPTACIÓN:
1. En /login pulso "He olvidado mi contraseña" y escribo
   ana@example.com. En la bandeja local aparece un email en español
   con un código y sin enlaces. Lo escribo, pongo una contraseña nueva
   y quedo dentro. La contraseña antigua ya no sirve.
2. Llega además el email "Tu contraseña de ATHLETE CORE se ha
   cambiado".
3. Con bruno@example.com el email llega en inglés.
4. "Entrar con un código por email" con carla@example.com: escribo el
   código y entro sin contraseña.
5. Con un código inventado veo "El código no es correcto o ha
   caducado". "Enviar otro código" no se puede pulsar hasta que pasan
   60 segundos.
6. Con un email inventado veo "No hay ninguna cuenta con este email" y
   en la bandeja no aparece nada.
```

### PR 1.7 — Registro y verificación del email

```
TAREA: que cualquiera pueda crear su cuenta y confirmarla con el
código que le llega por email.
RAMA: feat/registro
DECISIONES: D-038, D-040, D-041, D-043, D-044, D-058 y D-060.

INCLUYE:
1. /signup: nombre, email, contraseña con botón de mostrar, la casilla
   de D-060 y "Crear cuenta". Se guardan el idioma de la app, la
   unidad de peso y la fecha y versión de los términos.
2. /verify: el código de 6 dígitos, con "Enviar otro código".
3. Los avisos de D-043 al registrarse, con su botón resaltado: cuenta
   que ya existe y cuenta pendiente de confirmar.
   Seguridad: nada más confirmar el código, la app vuelve a guardar la
   contraseña recién escrita, para que valga siempre la última. Si ya
   no la tiene (se cerró la app entre medias), pide elegir una
   contraseña antes de seguir (D-043).
4. En /login: el enlace "Crear cuenta", que además se resalta con el
   mensaje "No hay ninguna cuenta con este email". Quien entra con una
   cuenta sin confirmar ve "Esta cuenta está pendiente de confirmar"
   con "Confirmar mi email" resaltado, que manda un código nuevo y
   lleva a /verify (la pantalla no cambia sola, D-043).
5. Las páginas /legal/terms y /legal/privacy con un texto de borrador,
   marcado como "Borrador".
6. Test de extremo a extremo: registrarse, leer el código de la
   bandeja local y confirmar.

NO INCLUYE: unirse con código (PR 1.9); crear negocio (PR 1.12); la
primera pantalla /start (PR 1.9). Después de confirmar se llega a
/welcome, que todavía es la pantalla de la Fase 0.

CRITERIOS DE ACEPTACIÓN:
1. Desde /login, "Crear cuenta". Sin marcar la casilla no me deja
   seguir. Con una contraseña de 7 caracteres me pide 8.
2. Con datos correctos llega un email, en el idioma en que tengo la
   app, con un código. Lo escribo y entro: veo /welcome.
3. Si me registro con ana@example.com veo "Ya existe una cuenta con
   este email", con "He olvidado mi contraseña" resaltado. La pantalla
   no cambia sola.
4. Empiezo un registro y cierro la app antes de escribir el código.
   Vuelvo a registrarme con el mismo email y otra contraseña: veo
   "Esta cuenta está pendiente de confirmar". La confirmo, cierro
   sesión y solo puedo entrar con la segunda contraseña.
5. En Studio, la fila de profiles del usuario nuevo tiene su nombre,
   su idioma y la fecha en que aceptó los términos.
6. /legal/terms y /legal/privacy se abren y dicen "Borrador".
```

### PR 1.8 — Base de datos: invitaciones, bajas y negocio

```
TAREA: adaptar las funciones de la base de datos a las reglas
decididas para el código, unirse y dar de baja.
RAMA: db/invitaciones-y-bajas
DECISIONES: D-050 a D-052, D-054, D-055 y D-060.

INCLUYE (en una migración nueva):
1. El generador de códigos de D-050: 8 caracteres sin 0, O, 1, I, L.
2. La vista previa (preview_invite) se puede llamar sin sesión y
   devuelve solo el nombre y la marca.
3. El tope de intentos de D-052 en la vista previa y en unirse.
4. join_tenant_with_code con un error distinto para cada caso de
   D-054. Ya no reactiva a un cliente dado de baja.
5. Dos funciones nuevas, solo para el dueño: dar de baja y reactivar
   a un cliente. Reactivar comprueba el límite del plan. Las dos se
   anotan en audit_log. Se retira el permiso de cambiar directamente
   la columna status de tenant_members.
6. Una función que devuelve los espacios del usuario. De los que está
   dado de baja devuelve solo el nombre del coach (para D-055).
7. create_tenant anota en audit_log la versión de las condiciones
   para coaches aceptadas (D-060).
8. Tests pgTAP de cada caso.
9. Seed: Norte Strength pasa al plan starter; la coach de Iron Lab es
   además clienta de Norte Strength; se añade fran@example.com, dado
   de baja en Norte Strength. Iron Lab queda con el plan lleno.
10. Tipos regenerados.

NO INCLUYE: pantallas; Storage para logos (PR 1.16); el flag de
clients (PR 1.10).

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. La descripción del PR lista qué test cubre cada caso de D-054 y de
   D-055.
3. En Studio, tenant_members muestra: Iron Lab con 3 clientes activos;
   Norte Strength con 3 activos (uno es la coach de Iron Lab) y uno
   archivado (Fran).
4. La app sigue funcionando: entran ana@example.com (cliente) y
   coach.iron@example.com (coach).
```

### PR 1.9 — Primera pantalla y unirse con código

```
TAREA: la primera pantalla de la app y el camino completo del cliente:
escribir el código, ver a su coach, crear la cuenta y quedar dentro.
RAMA: feat/unirse-con-codigo
DECISIONES: D-037, D-050 a D-052, D-054, D-056 y D-057.

INCLUYE:
1. /start, la primera pantalla de D-037: idioma arriba; el campo
   "Código de tu coach" y "Continuar" en primer plano; debajo, "¿Ya
   tienes cuenta? Entrar" y "¿Eres coach? Crea tu negocio". Sin
   sesión, "/" lleva aquí.
2. /join?code=…: la vista previa del coach (D-051), con sesión y sin
   ella, pintada con la marca del coach. Sin logo todavía: iniciales.
3. El código se recuerda en el dispositivo (7 días como máximo).
   Después de registrarse y confirmar, o de entrar, el alta se hace
   sola y se llega a /client. Mientras hay un código recordado,
   /signup, /verify y /login se ven con la marca de ese coach.
4. Todos los casos de D-054, cada uno con su mensaje, y el tope de
   D-052.
5. /welcome (con sesión y sin ningún espacio): campo de código,
   "Crear mi negocio" y "Cerrar sesión".
6. El código se escribe como indica D-050: sin importar mayúsculas,
   espacios ni guiones.
7. Test de extremo a extremo: abrir el enlace sin cuenta, registrarse,
   confirmar y quedar dentro como cliente.

NO INCLUYE: crear negocio (PR 1.12): hasta entonces, "Crea tu negocio"
y "Crear mi negocio" llevan a una pantalla que dice "Disponible
pronto". La pantalla "Ya no tienes acceso" (PR 1.11). Añadir un coach
desde el perfil (PR 1.14). Que el enlace abra la app instalada
(Fase 4).

SI PASA DE 300 LÍNEAS, se parte así:
- 1.9a: /start, la vista previa de /join, unirse con sesión, todos los
  mensajes de D-054, el tope de intentos y /welcome. Criterios 1, 2, 4
  a 10, entrando primero con una cuenta ya creada.
- 1.9b: recordar el código mientras se crea la cuenta, la marca del
  coach en /signup, /verify y /login, el alta automática al terminar y
  el test de extremo a extremo. Criterio 3.

CRITERIOS DE ACEPTACIÓN:
1. Sin sesión, al abrir la app veo la primera pantalla: idioma arriba,
   el campo del código y los dos enlaces debajo.
2. Escribo "norte001" en minúsculas y veo "Vas a entrenar con Norte
   Strength" con sus colores, y los botones "Crear cuenta" y "Ya tengo
   cuenta".
3. Creo una cuenta desde ahí: el registro y la confirmación se ven con
   los colores de Norte Strength y, al confirmar, entro en /client sin
   volver a escribir el código.
4. Abrir /join?code=NORTE001 sin sesión enseña la misma vista previa.
5. Con el código ABCD2345 veo "Este código no existe o ya no es
   válido. Pide a tu coach el código actual".
6. Una cuenta nueva con IRONLAB1 ve "Tu coach no tiene plazas libres
   ahora mismo. Avísale para que te haga hueco".
7. fran@example.com con NORTE001 ve "Tu coach te ha dado de baja.
   Pídele que te reactive".
8. ana@example.com abre /join?code=IRONLAB1 y entra directa a /client.
9. coach.norte@example.com con NORTE001 ve "Este es el código de tu
   propio negocio".
10. Tras 10 códigos equivocados seguidos veo "Demasiados intentos.
    Vuelve a probar en unos minutos".
```

### PR 1.10 — Módulo `clients`: lista y código de invitación

```
TAREA: que el coach vea quién ha entrado con su código, y pueda ver,
compartir y regenerar ese código.
RAMA: feat/modulo-clients
DECISIONES: D-050, D-051 y D-059.

INCLUYE:
1. El módulo clients (npm run new:module clients) y la migración que
   añade su flag, de tipo core.
2. /coach/clients, la lista de D-059: pestañas "Activos" y "Dados de
   baja", buscador por nombre, orden alfabético, etiqueta "Nuevo"
   durante 7 días, contador de plazas y aviso de plan lleno.
3. La tarjeta del código: verlo en dos grupos de cuatro, copiarlo,
   compartir el enlace y regenerarlo con confirmación (solo el dueño).
4. Lista vacía: "Aún no tienes clientes. Comparte tu código".
5. Los 4 estados de la pantalla: cargando, vacío, error y con datos.
6. La lista de miembros la da core/tenancy (ARQUITECTURA §6).
7. Una variable de entorno nueva y opcional con la dirección pública
   de la web, para montar el enlace. Si falta, se usa la dirección
   desde la que se está viendo la app.

NO INCLUYE: la ficha del cliente, dar de baja y reactivar (PR 1.11);
el email del cliente; el alta de un segundo coach (staff).

SI PASA DE 300 LÍNEAS, se parte así:
- 1.10a: el módulo, su flag y la lista (puntos 1, 2, 4, 5 y 6).
  Criterios 1, 2, 3, 6 y 7.
- 1.10b: la tarjeta del código y la variable de la dirección pública
  (puntos 3 y 7). Criterios 4 y 5.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com ve "Clientes" en el menú. Dentro: Ana, Bruno
   y Carla por orden alfabético, "3 de 3 plazas" y el aviso de que ha
   llegado al límite.
2. coach.norte@example.com ve 3 clientes activos y "3 de 10 plazas".
   En "Dados de baja" aparece Fran.
3. Si busco "die" solo queda Diego.
4. La tarjeta muestra el código "NORT E001". "Copiar" lo copia.
   "Compartir" abre el menú de compartir del dispositivo, o copia el
   enlace acabado en /join?code=NORTE001.
5. "Regenerar" pide confirmación. Al aceptar aparece un código nuevo
   de 8 caracteres, sin 0, O, 1, I ni L. NORTE001 deja de funcionar en
   /join, y Diego sigue entrando como siempre.
6. Un cliente que se acaba de unir (PR 1.9) aparece con la etiqueta
   "Nuevo".
7. ana@example.com no ve "Clientes" en su menú, y /coach/clients la
   devuelve a /client.
```

### PR 1.11 — Dar de baja y reactivar a un cliente

```
TAREA: que el coach pueda dar de baja a un cliente y reactivarlo, y
que el cliente dado de baja vea la app bloqueada.
RAMA: feat/baja-de-clientes
DECISIONES: D-055, D-056, D-059 y D-061.

INCLUYE:
1. La ficha del cliente, /coach/clients/:id: nombre, fecha de alta y
   el botón "Dar de baja" o "Reactivar".
2. Dar de baja pide confirmación y explica el efecto: "Dejará de ver
   tu contenido y liberará una plaza. Sus datos se guardan y puedes
   reactivarlo cuando quieras".
3. Reactivar. Con el plan lleno: "No tienes plazas libres. Da de baja
   a otro cliente o cambia de plan".
4. Para el cliente dado de baja de su único coach, /welcome muestra
   "Ya no tienes acceso a [nombre del coach]", con la marca de
   ATHLETE CORE y las tres salidas de D-055.
5. Si le dan de baja con la app abierta, al volver a la app llega a
   esa pantalla (D-061).

NO INCLUYE: borrar los datos del cliente; avisarle por email; que el
propio cliente deje a su coach (Fase 4); las pestañas de rutinas y
progreso de la ficha (Fases 2 y 3).

CRITERIOS DE ACEPTACIÓN:
1. coach.norte@example.com abre la ficha de Diego y pulsa "Dar de
   baja". Tras confirmar, Diego pasa a "Dados de baja" y el contador
   baja a "2 de 10 plazas".
2. diego@example.com entra y ve "Ya no tienes acceso a Norte
   Strength", con los colores de ATHLETE CORE. Si escribe NORTE001 ve
   "Tu coach te ha dado de baja. Pídele que te reactive".
3. coach.norte@example.com reactiva a Diego, y Diego vuelve a entrar
   en /client como antes.
4. coach.iron@example.com (plan lleno) da de baja a Carla: "2 de 3
   plazas". Una cuenta nueva ya puede unirse con IRONLAB1. Después,
   al reactivar a Carla ve "No tienes plazas libres…".
5. Con Diego dentro en otra ventana, la coach lo da de baja. Cuando
   Diego vuelve a su ventana ve la pantalla de "Ya no tienes acceso".
```

### PR 1.12 — Crear negocio y primeros pasos del coach

```
TAREA: que un coach pueda crear su negocio y sepa qué hacer después.
RAMA: feat/crear-negocio
DECISIONES: D-037, D-048, D-049 y D-060.

INCLUYE:
1. "¿Eres coach? Crea tu negocio" en /start lleva al registro. La
   intención se recuerda en el dispositivo y, al confirmar la cuenta,
   se llega a la pantalla de crear negocio.
2. La pantalla de crear negocio: el nombre (de 2 a 40 caracteres) y la
   casilla "Acepto las condiciones para coaches", con enlace a
   /legal/coach-terms (texto de borrador).
3. Al crearlo se llega a /coach. La marca inicial es el nombre del
   negocio con los colores de ATHLETE CORE y el modo oscuro.
4. La tarjeta de primeros pasos de D-049 en el inicio del coach.
5. "Crear mi negocio" en /welcome lleva a la misma pantalla. Quien ya
   es dueño de un negocio no ve esa opción.

NO INCLUYE: editar la marca (PR 1.15); planes de pago (Fase 5); el
alta de un segundo coach (staff).

CRITERIOS DE ACEPTACIÓN:
1. Desde /start pulso "¿Eres coach? Crea tu negocio", me registro y,
   al confirmar el email, veo la pantalla de crear negocio.
2. Con un nombre de una letra, o sin marcar la casilla, no me deja
   seguir.
3. Con "Fuerza Sur" llego a /coach: veo el nombre Fuerza Sur, los
   colores de ATHLETE CORE y la tarjeta de primeros pasos con sus dos
   enlaces.
4. En Clientes veo "0 de 3 plazas", la lista vacía y un código de 8
   caracteres.
5. Otra cuenta nueva se une con ese código. La tarjeta de primeros
   pasos deja de verse.
6. coach.norte@example.com no ve "Crear mi negocio" en ningún sitio.
```

### PR 1.13 — Perfil y cuenta

```
TAREA: que cada usuario pueda ver y cambiar sus datos y cerrar sesión.
RAMA: feat/perfil
DECISIONES: D-042, D-045, D-057 y D-058.

INCLUYE:
1. /client/profile para el cliente, y el apartado "Mi cuenta" de
   /coach/settings para el coach, con lo mismo: nombre, idioma, unidad
   de peso, el email (solo se muestra), cambiar la contraseña,
   enlaces a los textos legales y cerrar sesión.
2. Cambiar el idioma cambia la app al momento y se guarda en el
   perfil y en los datos de la cuenta (user_metadata.locale), para que
   los emails lleguen en el idioma nuevo (D-044). Al entrar en otro
   dispositivo, la app toma el idioma del perfil.
3. Cambiar la contraseña pide la actual, salvo a quien entró con un
   código por email (D-042). Después la app cierra las sesiones de los
   demás dispositivos.
4. El botón provisional de cerrar sesión de la cabecera desaparece.
5. En el perfil del cliente, pequeño: "Con tecnología de ATHLETE
   CORE".

NO INCLUYE: foto de perfil; cambiar el email; borrar la cuenta
(Fase 4); "Mis espacios" (PR 1.14); la marca (PR 1.15).

CRITERIOS DE ACEPTACIÓN:
1. ana@example.com cambia su nombre en Perfil. coach.iron@example.com
   ve el nombre nuevo en su lista de clientes.
2. Ana pone el idioma en español: la app cambia al momento. Cierra
   sesión, vuelve a entrar (también desde otro navegador) y sigue en
   español. Si pide un código por email, llega en español. (En el
   seed, Ana tiene la cuenta en inglés desde el PR 1.13.)
3. Ana cambia la unidad a lb y, al recargar, sigue en lb.
4. Al cambiar la contraseña con la actual equivocada ve "La contraseña
   no es correcta". Con la correcta se cambia y llega el email de
   aviso.
5. El email se ve, pero no se puede editar.
6. coach.norte@example.com tiene las mismas opciones en Ajustes, "Mi
   cuenta".
7. "Cerrar sesión" está aquí y ya no en la cabecera.
```

### PR 1.14 — Selector de espacio y "Mis espacios"

```
TAREA: que quien pertenece a más de un negocio elija con cuál entrar,
y que cualquiera pueda añadir un coach o crear su negocio después.
RAMA: feat/selector-de-espacio
DECISIONES: D-048 y D-056.

INCLUYE:
1. /select: la lista de espacios, cada uno con su logo o sus
   iniciales, su nombre y la etiqueta "Coach" o "Cliente".
2. Se recuerda en el dispositivo el último espacio usado, y se entra
   directamente en él.
3. El apartado "Mis espacios" en el perfil y en los ajustes: la lista,
   cambiar de espacio, "Añadir un coach con código" y, para quien no
   tiene negocio, "Crear mi negocio".

NO INCLUYE: dejar un espacio por decisión propia (Fase 4).

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com (dueña de Iron Lab y clienta de Norte
   Strength) entra por primera vez y ve el selector con dos filas:
   Iron Lab "Coach" y Norte Strength "Cliente".
2. Elige Norte Strength y entra en /client con esa marca. Cierra la
   app, la abre y entra directa en Norte Strength.
3. En "Mis espacios" cambia a Iron Lab y llega a /coach con la marca
   de Iron Lab.
4. elena@example.com (un solo espacio) no ve nunca el selector. Desde
   "Mis espacios" crea su negocio: ahora es coach y clienta a la vez,
   y la próxima vez que entra ve el selector.
5. Una cuenta que es clienta de un coach añade otro con "Añadir un
   coach con código" y pasa a tener dos espacios.
```

### PR 1.15 — Marca: nombre, colores y modo

```
TAREA: que el coach personalice el nombre, los colores y el modo que
ven sus clientes.
RAMA: feat/marca-del-coach
DECISIONES: D-028 y D-057.

INCLUYE:
1. El apartado "Marca" de /coach/settings, solo para el dueño: nombre
   del negocio, color principal y de acento (paleta de 12 colores o
   uno propio), modo claro u oscuro, vista previa, "Volver a los
   colores de ATHLETE CORE" y "Guardar".
2. Guardar el nombre actualiza el nombre del negocio y el de la marca.

NO INCLUYE: el logo (PR 1.16).

CRITERIOS DE ACEPTACIÓN:
1. coach.norte@example.com cambia el color principal: la vista previa
   cambia antes de guardar. Al guardar cambia toda su app.
2. diego@example.com abre la app y ve el color nuevo. La vista previa
   de /join con el código de ese coach también lo enseña.
3. Con un color muy claro (un amarillo) los botones y los textos se
   siguen leyendo bien.
4. Al cambiar el nombre a "Norte Barbell" cambia en la cabecera, en
   la lista de espacios y en la vista previa del código.
5. Cambiar entre claro y oscuro cambia el fondo de la app.
6. "Volver a los colores de ATHLETE CORE" recupera los originales.
7. Un nombre de una letra no se puede guardar.
```

### PR 1.16 — Marca: logo

```
TAREA: que el coach suba su logo y se vea en toda la app.
RAMA: feat/logo-del-coach
DECISIONES: D-051 y D-057.

INCLUYE:
1. Una migración con el espacio de Storage para logos: ruta que
   empieza por el tenant_id; solo el dueño sube, cambia y borra;
   cualquiera puede leer. Con su test de aislamiento.
2. En "Marca": subir, cambiar y quitar el logo. Se admiten PNG, JPG y
   WebP de 2 MB como máximo.
3. El logo se ve en la cabecera, en el selector, en "Mis espacios", en
   la vista previa del código y en el registro con marca. Sin logo,
   las iniciales sobre el color principal.

NO INCLUYE: recortar o editar la imagen dentro de la app.

CRITERIOS DE ACEPTACIÓN:
1. coach.norte@example.com sube un PNG de menos de 2 MB: se ve en la
   vista previa y, al guardar, en la cabecera.
2. diego@example.com lo ve en su app. Abrir /join?code=… sin sesión
   también lo enseña.
3. Con una imagen de 3 MB ve "El logo no puede pasar de 2 MB". Con un
   SVG o un PDF ve "Formato no admitido. Usa PNG, JPG o WebP".
4. "Quitar logo" vuelve a enseñar las iniciales.
5. npm run db:test demuestra que una coach no puede cambiar el logo
   de otro negocio.
```

### PR 1.17 — Staging y emails reales

```
TAREA: poner en marcha el entorno de pruebas en la nube (staging) y
el envío real de emails.
RAMA: chore/staging
DECISIONES: D-013, D-046, D-060 y D-063. Pendiente P-01.

ANTES DE PEDIRLO, el propietario tiene que tener:
- El dominio comprado (P-01).
- Una cuenta de Supabase (plan gratuito, D-063) y otra de Resend.

INCLUYE:
1. Una guía paso a paso en supabase/README.md, y el agente acompaña al
   propietario mientras la sigue: crear el proyecto de staging en una
   región de la Unión Europea; aplicar las migraciones; dejar las
   cuentas configuradas igual que en local (confirmación, contraseña,
   códigos y plantillas); conectar Resend por SMTP; verificar el
   dominio; subir el tope de emails por hora de Supabase a 100; cargar
   los datos inventados.
2. Comprobar las consecuencias del plan gratuito de D-063 (proyectos,
   pausa y copias de seguridad) y corregir D-063 si algo ha cambiado.
   Explicar en la guía cómo reanudar staging si se pausa.
3. Las variables de staging, documentadas en .env.example sin valores.
4. docs/ESTADO.md: la Fase 1 queda terminada.

NO INCLUYE: producción (solo el propietario, AGENTS.md regla 12);
publicar la web (P-03); las apps de móvil (Fase 4).

CRITERIOS DE ACEPTACIÓN:
1. Con la app de mi ordenador apuntando a staging, me registro con mi
   email de verdad y el código me llega en menos de un minuto.
2. El remitente es "ATHLETE CORE" con una dirección de mi dominio, y
   el email no cae en spam en Gmail ni en Outlook.
3. Los emails llegan en español o en inglés según el idioma de la app.
4. Recuperar la contraseña funciona de principio a fin.
5. En el repositorio no hay ninguna clave ni contraseña.
```

---

## 6. Fase 2 — Ejercicios y rutinas

El diseño está decidido en `docs/DECISIONES.md` (D-069 a D-088). Son **18 PR en 5 lotes**. Se piden **en este orden y de uno en uno**, cada uno en su chat. Una tarea está hecha si su archivo está en `docs/cambios/` de `main` (D-153): las marcas "hecho" de la tabla las pone el PR de cierre de cada lote, no los PR normales.

| Lote | PR | Qué hace | Rama |
|---|---|---|---|
| 1. Ejercicios | 2.1 | Base de datos: ejercicios | `db/ejercicios` |
| | 2.2 | Los 120 ejercicios de la plataforma | `db/biblioteca-de-ejercicios` |
| | 2.3 | Ejercicios: lista, buscador y filtros | `feat/modulo-exercises` |
| | 2.4 | Crear, editar, archivar y recuperar ejercicios | `feat/editar-ejercicios` |
| 2. Plantilla | 2.5 | Base de datos: rutinas | `db/rutinas` |
| | 2.6 | Base de datos: guardar una rutina de una vez | `db/guardar-rutina` |
| | 2.7 | Rutinas: lista de plantillas | `feat/modulo-programs` |
| | 2.8 | Editor: los días del ciclo | `feat/editor-dias` |
| 3. Rellenar | 2.9 | Editor: los ejercicios de cada día | `feat/editor-ejercicios` |
| | 2.10 | Editor: series y prescripción | `feat/editor-series` |
| | 2.11 | Copiar y duplicar | `feat/copiar-y-duplicar` |
| 4. Asignar | 2.12 | Base de datos: asignar | `db/asignar-rutinas` |
| | 2.13 | Asignar a clientes y pestaña "Asignadas" | `feat/asignar-rutinas` |
| | 2.14 | Ficha del cliente: pestaña "Rutina" | `feat/rutina-en-la-ficha` |
| | 2.15 | El cliente ve su rutina | `feat/rutina-del-cliente` |
| 5. Bloques y remates | 2.16 | Varios bloques | `feat/bloques` |
| | 2.17 | Superseries | `feat/superseries` |
| | 2.18 | Inicio: avisos del coach y "Hoy toca" del cliente | `feat/inicio-con-rutinas` |

### Cómo se trabaja por lotes (D-069)

- **Un lote no empieza hasta que el anterior está fusionado en `main`** con el visto bueno del propietario (D-068). Dentro de un lote, un PR puede salir de la rama del anterior, apilado (D-064).
- **Al terminar un lote**, el agente le dice al propietario qué probar en la app (la línea "Al terminar el lote" de abajo) y espera su "adelante" para fusionar.
- **Unas 300 líneas de verdad por PR.** Cuentan el código, el SQL y los tests. No cuentan `database.types.ts` ni los datos (la lista de ejercicios y el seed). Si a mitad se ve que va a pasar de 400, el agente para, lo dice y lo parte como indica su bloque ("SI PASA DE 300 LÍNEAS").

| Lote | Al terminar el lote, el propietario puede… |
|---|---|
| 1 | Entrar como coach, ver los 120 ejercicios, buscarlos, crear los suyos y archivarlos |
| 2 | Crear una plantilla, poner los días del ciclo con sus descansos y guardarla |
| 3 | Montar entera su rutina real, con ejercicios y series, y copiarla |
| 4 | Asignarla a Ana y verla entrando como Ana |
| 5 | Hacer una rutina que cambia cada semana o cada mes, y ver los avisos en el inicio |

### Lo que dan por hecho todos los bloques

- Se abre con la cabecera de §0 y, debajo, el bloque del PR. Se termina como indica AGENTS.md §8.
- **Nada de la Fase 3:** ni "Iniciar entreno", ni apuntar series, ni gráficas (D-088).
- **Los PR de base de datos** llevan, en la misma migración, `tenant_id`, permisos (`grant`) explícitos, RLS con políticas y su test de aislamiento en `supabase/tests/` (AGENTS.md §5 y `docs/referencia/plantilla-tabla-negocio.sql`). Cada bloque dice qué casos 15 a 19 y 28 de `docs/referencia/pruebas-aislamiento.sql` cubre; la descripción del PR dice qué test cubre cada uno. Terminan con los tipos regenerados (`npm run db:types`).
- **Zonas protegidas:** los PR que tocan `supabase/` o `src/core/` lo hacen porque la tarea lo pide. Cada bloque dice cuáles; se repite en el apartado "Zonas protegidas" del PR.
- Textos en inglés y en español. Pantallas probadas en ancho de móvil y de escritorio, **con las mismas funciones en los dos** (D-085). Toda pantalla con datos trata sus 4 estados: cargando, vacío, error y con datos.
- Todo formulario cumple D-061: sin conexión, error inesperado y botón desactivado mientras envía.
- Los nombres de tablas y funciones que aparecen en los bloques son orientativos. Lo que hace cada una, no.

Para comprobar los criterios en tu ordenador:

- Abre **Docker Desktop**. Después, `npm run db:start`, `npm run db:reset` y `npm run dev`.
- Usuarios inventados, todos con la contraseña `password123`: `coach.iron@example.com` (Iron Lab: Ana, Bruno y Carla) y `coach.norte@example.com` (Norte Strength: Diego y Elena; Fran está dado de baja). Los clientes entran con `ana@example.com`, `bruno@example.com`, etc.
- **Las cuentas del seed están en inglés**, salvo la de Carla. Para ver la app en español: Ajustes (coach) o Perfil (cliente) → Idioma. Por eso los ejercicios de la plataforma salen en los criterios con su nombre en inglés ("Lat pulldown") y los que escribió el coach, en español ("Remo Gironda agarre amplio").
- **Cada lista de criterios parte del seed recién cargado** (`npm run db:reset`). "Prueba" es una plantilla semanal que creas tú con "Nueva plantilla" cuando un criterio la nombra y no la tienes.
- La base de datos se ve en `http://127.0.0.1:54323` (Studio).

---

### PR 2.1 — Base de datos: ejercicios

```
TAREA: crear las tablas de ejercicios: el catálogo de la plataforma y
los ejercicios de cada negocio.
RAMA: db/ejercicios
DECISIONES: D-071, D-072, D-073 y D-086.
ZONAS PROTEGIDAS: supabase/.

ANTES DE EMPEZAR: comprueba que docs/ARQUITECTURA.md §8 ya recoge la
excepción del catálogo de ejercicios. Si todavía dice "Pendiente de
decidir: una biblioteca global de ejercicios", para y pregunta: ese
cambio lo aprueba el propietario.

INCLUYE (en una migración nueva):
1. El catálogo de la plataforma: una tabla SIN tenant_id, de solo
   lectura para cualquier usuario con sesión, como plans o features.
   Guarda, de cada ejercicio: una clave fija en inglés, el nombre en
   inglés y en español, el grupo muscular, el material, la forma de
   medir y si es unilateral. En este PR queda vacío.
2. Los ejercicios del negocio: tabla de negocio según la plantilla
   (tenant_id, unique (tenant_id, id), índices por tenant_id,
   updated_at con su trigger). Guarda: nombre (1 a 80 caracteres;
   vacío mientras valga el del catálogo), de qué ejercicio del
   catálogo viene (opcional), forma de medir, unilateral, grupo,
   material, instrucciones (hasta 2.000), enlace de vídeo (solo
   https://), cuándo se archivó y quién lo creó.
3. Las listas cerradas de D-072: 4 formas de medir, 14 grupos y 8
   materiales. Un valor fuera de la lista se rechaza.
4. Permisos y RLS: el coach (owner y staff) lee, crea y edita los
   ejercicios de su negocio. NADIE los borra: no hay permiso de
   borrado (D-073). El cliente todavía no lee nada (llega en el PR 2.5).
5. Al crearse un negocio recibe una copia de cada ejercicio del
   catálogo. No se toca create_tenant: se hace con un trigger propio.
6. El tope de D-086: 1.000 ejercicios sin archivar por negocio.
7. El flag "exercises", de tipo core. Si un flag sin módulo rompe
   algún test, se deja para el PR 2.3 y se dice en el resumen.
8. Tests pgTAP:
   - Caso 15: un coach no puede crear ni editar ejercicios en el
     negocio de otro, ni los ve.
   - Caso 18 (la mitad): un cliente no puede crear ejercicios.
   - Caso 28: updated_at cambia solo al editar.
   - Sin sesión no se lee nada. Nadie puede borrar. El catálogo se
     lee pero no se escribe. Un negocio nuevo recibe la copia (con
     una fila de catálogo puesta en el propio test). El tope.

NO INCLUYE: los 120 ejercicios (PR 2.2); las tablas de rutinas ni la
regla de "no cambiar la forma de medir de un ejercicio usado" (PR
2.5); ninguna pantalla.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio existen las dos tablas, vacías y con el candado de RLS.
3. La descripción del PR dice qué test cubre los casos 15 y 28 y cada
   regla de la lista.
4. La app arranca y se ve igual que antes de este PR.
```

### PR 2.2 — Los 120 ejercicios de la plataforma

```
TAREA: cargar en el catálogo los 120 ejercicios de la plataforma y
repartirlos a los negocios que ya existen.
RAMA: db/biblioteca-de-ejercicios
DECISIONES: D-071 y D-072.
ZONAS PROTEGIDAS: supabase/.

INCLUYE (en una migración nueva):
1. Las 120 filas de docs/referencia/biblioteca-ejercicios.md, tal
   cual: clave, nombre en español y en inglés, grupo, material,
   forma de medir y unilateral. Este PR no decide nada: si algo de la
   lista parece un error, se pregunta al propietario.
2. La copia para los negocios que ya existen (staging). Repetirla no
   duplica nada.
3. Tests pgTAP: el catálogo tiene 120 filas con claves únicas; un
   negocio nuevo recibe 120 ejercicios; ejecutar la copia dos veces
   deja 120.

NO INCLUYE: instrucciones ni vídeos (D-074); pantallas.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio, el catálogo tiene 120 filas, y la tabla de ejercicios,
   240: 120 de Iron Lab y 120 de Norte Strength.
3. Creo un negocio nuevo desde la app ("¿Eres coach?") y en Studio
   ese negocio tiene sus 120 ejercicios.
4. Abro tres filas al azar del catálogo y coinciden con el documento.
```

### PR 2.3 — Ejercicios: lista, buscador y filtros

```
TAREA: que el coach vea sus ejercicios y los encuentre rápido.
RAMA: feat/modulo-exercises
DECISIONES: D-071, D-072, D-073 y D-085.

INCLUYE:
1. El módulo exercises (npm run new:module exercises), en el
   registro, con su README. En el menú del coach: "Ejercicios"
   (orden 30, después de Rutinas).
2. /coach/exercises: la lista por orden alfabético. Cada fila: el
   nombre, el grupo muscular, el material, la etiqueta "Unilateral" y
   la etiqueta "Propio" en los que creó el coach.
3. El nombre de un ejercicio del catálogo que el coach no ha cambiado
   se ve en el idioma del usuario (D-071).
4. Buscador por nombre, sin importar tildes ni mayúsculas. La
   búsqueda se hace en la app, sobre la lista ya cargada.
5. Filtros: grupo muscular, material y origen ("Todos", "Míos", "De
   la plataforma"). Se combinan entre sí y con el buscador.
6. Pestañas "Activos" y "Archivados", con el número de cada una.
7. Los 4 estados. Vacío por búsqueda: "Ningún ejercicio coincide".
8. Lógica de búsqueda y filtros en model/, con tests unitarios.

NO INCLUYE: crear, editar, archivar ni recuperar (PR 2.4). La
pestaña "Archivados" existe pero estará vacía.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com ve "Ejercicios" en el menú. Dentro, 120
   ejercicios por orden alfabético, en inglés.
2. Cambio la app a español y los mismos ejercicios se ven en español.
3. En español, busco "jalon" (sin tilde) y quedan 3: "Jalón al
   pecho", "Jalón con agarre estrecho" y "Jalón con agarre neutro".
4. Filtro por "Pecho" y "Máquina" y quedan 4.
5. Busco "zzzz" y veo "Ningún ejercicio coincide".
6. Con la base de datos parada (npm run db:stop) veo un mensaje de
   error con "Reintentar".
7. ana@example.com no ve "Ejercicios" en su menú, y /coach/exercises
   la devuelve a /client.
8. En un móvil la lista y los filtros se usan igual que en el
   ordenador.
```

### PR 2.4 — Crear, editar, archivar y recuperar ejercicios

```
TAREA: que el coach cree sus ejercicios y cambie, archive y recupere
cualquiera de su lista.
RAMA: feat/editar-ejercicios
DECISIONES: D-071 a D-074.

INCLUYE:
1. "Nuevo ejercicio": nombre y forma de medir (obligatorios);
   unilateral, grupo, material, instrucciones y enlace de vídeo
   (opcionales). Validado con Zod.
2. Editar cualquier ejercicio de la lista, venga o no del catálogo.
3. "Restaurar original", solo en los que vienen del catálogo y han
   cambiado: vuelven al nombre y los datos del catálogo.
4. "Archivar" y, en la pestaña "Archivados", "Recuperar". Nunca se
   borra (D-073).
5. "Duplicar": crea una copia propia y abre su formulario.
6. El enlace de vídeo solo admite https://. Se abre fuera de la app
   (D-074).
7. Con una búsqueda sin resultados: "Crear «lo escrito»", que abre el
   formulario con ese nombre ya puesto.
8. En móvil el formulario ocupa la pantalla; en escritorio, un panel.

NO INCLUYE: la regla de no cambiar la forma de medir de un ejercicio
que ya está en una rutina (llega con las rutinas, PR 2.5 y 2.9);
subir vídeos; instrucciones de serie para el catálogo.

SI PASA DE 300 LÍNEAS, se parte así:
- 2.4a: crear y editar (puntos 1, 2, 6, 7 y 8). Criterios 1 a 4 y 8.
- 2.4b: archivar, recuperar, duplicar y restaurar (puntos 3, 4 y 5).
  Criterios 5 a 7.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com crea "Flexiones con mochila", medido en
   "Peso corporal y repeticiones". Aparece en la lista con la
   etiqueta "Propio".
2. Busco "sentadilla lateral", no existe, pulso "Crear «sentadilla
   lateral»" y el formulario se abre con ese nombre.
3. Cambio el nombre de "Lat pulldown" a "Jalón agarre amplio". Tras
   recargar sigue así, en inglés y en español.
4. Un enlace de vídeo que no empieza por https:// no se guarda y el
   formulario dice por qué.
5. "Restaurar original" en ese ejercicio lo devuelve a "Lat pulldown".
6. Archivo "Burpee": desaparece de "Activos" y aparece en
   "Archivados". "Recuperar" lo devuelve.
7. Duplico "Push-up": aparece una copia con la etiqueta "Propio".
8. coach.norte@example.com no ve "Flexiones con mochila" ni ningún
   cambio de Iron Lab.
```

### PR 2.5 — Base de datos: rutinas

```
TAREA: crear las tablas de las rutinas, con sus permisos y sus tests
de aislamiento. Son las primeras tablas de negocio con datos de
clientes: aquí se escriben los casos que esperaban desde la Fase 1.
RAMA: db/rutinas
DECISIONES: D-075 a D-078, D-081, D-083, D-084 y D-086.
ZONAS PROTEGIDAS: supabase/.

INCLUYE (en una migración nueva):
1. Cinco tablas de negocio según la plantilla, con claves compuestas
   (tenant_id, …) entre ellas:
   - Rutinas: nombre (1 a 80); el cliente (vacío = plantilla; clave
     compuesta a tenant_members); de qué plantilla salió (solo
     informativo); fecha de inicio y bloque desde el que se cuenta
     (D-083); modo, calendario o lista (D-082); cuándo se terminó;
     cuándo se archivó; quién la creó; updated_at.
   - Bloques: rutina, posición, nombre (hasta 40), días del ciclo
     (1 a 28) y vueltas (1 a 52; vacío solo en el último bloque,
     que entonces no tiene fecha de fin, D-075).
   - Días: bloque, número de día dentro del ciclo, entreno o
     descanso, nombre (hasta 40), subtítulo (hasta 60) y lugar
     (hasta 20).
   - Ejercicios del día: día, posición, el ejercicio (clave
     compuesta a los ejercicios del negocio), grupo de superserie
     (opcional, D-077), descanso en segundos (hasta 3.600) y nota
     (hasta 500).
   - Series: ejercicio del día, posición; repeticiones mínima y
     máxima (1 a 100), o tiempo en segundos, o distancia en metros;
     intensidad (ninguna, RIR 0-10, RPE 1-10 con medios, o al fallo);
     carga objetivo en kg (hasta 1.000).
2. Permisos y RLS:
   - El coach (owner y staff) LEE todas las rutinas de su negocio.
   - El cliente LEE solo las rutinas en las que él es el cliente, con
     todo su contenido. Nunca plantillas ni rutinas de otros.
   - Un cliente dado de baja no lee nada (ya lo hace is_member).
   - Nadie escribe directamente en estas tablas desde la app: se
     escriben con funciones (PR 2.6 y 2.12), como las demás
     operaciones sensibles (ARQUITECTURA §8).
   - El cliente pasa a poder leer los ejercicios del negocio que
     aparecen en sus rutinas, y solo esos.
3. La regla de D-072: la forma de medir y "unilateral" de un
   ejercicio no cambian si ya está en alguna rutina.
4. El flag "programs", de tipo core (misma salvedad que en el PR 2.1).
5. Seed: las plantillas de docs/referencia/rutinas-de-ejemplo.md
   ("Casa + Gym" y "Pecho / Espalda y Brazo / Pierna" en Iron Lab;
   "Fuerza básica" en Norte Strength), con sus ejercicios propios.
6. Tests pgTAP:
   - Caso 15: nadie escribe directamente, ni en su negocio ni en el
     de otro; un coach no ve las rutinas de otro negocio.
   - Caso 16: la clave compuesta impide poner a un cliente de otro
     coach en una rutina.
   - Caso 17: la clave compuesta impide usar un ejercicio o un bloque
     de otro negocio.
   - Caso 18: el cliente lee su rutina y no puede crear ni cambiar
     nada.
   - Caso 19: un cliente no ve la rutina de otro cliente del mismo
     coach, ni las plantillas.
   - Caso 28: updated_at cambia solo al editar una rutina.
   - Además: un cliente dado de baja no ve su rutina; el cliente lee
     los ejercicios de su rutina y ningún otro; la regla del punto 3.

NO INCLUYE: las funciones para guardar (PR 2.6) y para asignar (PR
2.12); la regla del día saltado (Fase 3: se añade entonces);
pantallas.

SI PASA DE 300 LÍNEAS, se parte así:
- 2.5a: rutinas, bloques y días, con su RLS y los casos 15, 16, 18,
  19 y 28.
- 2.5b: ejercicios del día y series, la lectura de ejercicios por el
  cliente, la regla del punto 3, el caso 17 y el seed.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio, las cinco tablas tienen el candado de RLS.
3. En Studio, la tabla de rutinas tiene 3 filas: dos de Iron Lab y
   una de Norte Strength, las tres sin cliente.
4. La descripción del PR dice qué test cubre cada uno de los casos
   15, 16, 17, 18, 19 y 28.
5. La app arranca y se ve igual que antes de este PR.
```

### PR 2.6 — Base de datos: guardar una rutina de una vez

```
TAREA: la función con la que el editor guarda una rutina entera, o
todo o nada.
RAMA: db/guardar-rutina
DECISIONES: D-079 y D-086.
ZONAS PROTEGIDAS: supabase/.

INCLUYE (en una migración nueva):
1. Una función que recibe una rutina completa (sus datos, sus
   bloques, días, ejercicios y series) y la crea o la actualiza en
   una sola operación. Si algo falla, no se guarda nada.
2. Solo la puede usar el coach (owner o staff) del negocio de esa
   rutina. Todos los ejercicios tienen que ser de ese negocio.
3. Conserva los identificadores de lo que no ha cambiado: la Fase 3
   los necesita (D-087). Lo que ya no viene, se borra.
4. Comprueba los topes de D-086 y devuelve un error distinto para
   cada uno.
5. Guardado desde otro dispositivo (D-079): si la rutina cambió desde
   que se cargó, la función no guarda y lo dice.
6. Un ejercicio archivado se puede conservar en una rutina que ya lo
   tenía, pero no añadirse a una rutina nueva (D-073).
7. Archivar y recuperar una plantilla, con el tope de 300 plantillas
   sin archivar.
8. Tests pgTAP de cada regla, y además: un cliente no puede usar la
   función; un coach no puede guardar en el negocio de otro (caso
   15, por función); una rutina de cliente se guarda igual que una
   plantilla, sin cambiar de cliente.

NO INCLUYE: asignar, terminar ni reiniciar (PR 2.12); pantallas.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. La descripción del PR lista qué test cubre cada regla, del punto 2
   al 7.
3. La app arranca y se ve igual que antes de este PR.
```

### PR 2.7 — Rutinas: lista de plantillas

```
TAREA: que el coach vea sus plantillas y pueda crear, renombrar y
archivar una.
RAMA: feat/modulo-programs
DECISIONES: D-075, D-078, D-079 y D-085.

INCLUYE:
1. El módulo programs (npm run new:module programs), en el registro,
   con su README. En el menú del coach: "Rutinas" (orden 20, entre
   Clientes y Ejercicios).
2. /coach/programs: la lista de plantillas por orden alfabético. Cada
   fila: el nombre, "Semanal" o "Ciclo de N días", cuántos días de
   entreno tiene y cuándo se editó por última vez. Con varios
   bloques, "N bloques".
3. Buscador por nombre.
4. "Nueva plantilla": pide el nombre y cuántos días dura el ciclo (7
   por defecto). La crea con un bloque sin fecha de fin y todos sus
   días de descanso, y abre el editor (PR 2.8; hasta entonces,
   vuelve a la lista).
5. Renombrar, archivar y recuperar. Las archivadas se ven con un
   filtro "Archivadas".
6. En model/, el esquema Zod de una rutina completa (el "documento"
   que carga y guarda el editor), con sus tipos y sus tests.
7. Los 4 estados. Vacío: "Aún no tienes plantillas. Crea la primera".

NO INCLUYE: el editor (PR 2.8 a 2.10); la pestaña "Asignadas" (PR
2.13); duplicar una plantilla (PR 2.11).

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com ve "Rutinas" en el menú, entre "Clientes" y
   "Ejercicios". Dentro, dos plantillas: "Casa + Gym" (semanal, 4
   días de entreno) y "Pecho / Espalda y Brazo / Pierna" (ciclo de 8
   días, 4 días de entreno).
2. Creo "Prueba" con un ciclo de 10 días y aparece en la lista como
   "Ciclo de 10 días · 0 días de entreno".
3. La renombro a "Prueba 2" y, tras recargar, sigue así.
4. La archivo: desaparece. Con el filtro "Archivadas" la veo y la
   recupero.
5. coach.norte@example.com solo ve "Fuerza básica".
6. ana@example.com no ve "Rutinas" en su menú, y /coach/programs la
   devuelve a /client.
7. Un negocio recién creado ve "Aún no tienes plantillas. Crea la
   primera".
```

### PR 2.8 — Editor: los días del ciclo

```
TAREA: el editor de una rutina, en su primera parte: los días del
ciclo de un bloque, y guardar sin perder nada.
RAMA: feat/editor-dias
DECISIONES: D-075, D-079 y D-085.

INCLUYE:
1. /coach/programs/:id, el editor. En este PR trabaja con el primer
   bloque de la rutina.
2. Cuántos días dura el ciclo (1 a 28). Con 7 se llama "Semanal" y
   los días son lunes a domingo; con otro número, "Día 1, Día 2…".
3. Cada día: de entreno o de descanso. En los de entreno: nombre,
   subtítulo ("Tirón + pierna") y lugar ("Casa", "Gym"), opcionales.
   Se ve cuántos ejercicios y series tiene cada día.
4. Acortar el ciclo cuando sobran días con contenido pide
   confirmación.
5. "Guardar cambios" (D-079): guarda todo de una vez con la función
   del PR 2.6. El botón solo se activa si hay cambios.
6. Aviso al intentar salir con cambios sin guardar.
7. Recuperación en el dispositivo: si la app se cierra con cambios,
   al volver a abrir esa rutina se ofrece "Recuperar" o "Descartar".
   Lo guardado en el dispositivo se valida con Zod al leerlo y se
   olvida al cerrar sesión.
8. Si la rutina se guardó desde otro dispositivo: "Esta rutina se ha
   cambiado desde otro dispositivo", con "Volver a cargar". No se
   pisa lo guardado.
9. Móvil: la lista de días y, al tocar uno, ese día. Escritorio: los
   días a la izquierda y el día elegido a la derecha.
10. El estado del editor vive en model/ como lógica pura, con tests
    unitarios. Guardar no pierde los ejercicios ni las series que la
    rutina ya tenía, aunque este PR todavía no los enseñe.

NO INCLUYE: añadir o cambiar ejercicios y series (PR 2.9 y 2.10);
varios bloques (PR 2.16); copiar y duplicar (PR 2.11).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.8a: el editor y "Guardar cambios" (puntos 1 a 5, 9 y 10).
  Criterios 1 a 4 y 8.
- 2.8b: aviso al salir, recuperación y guardado desde otro
  dispositivo (puntos 6, 7 y 8). Criterios 5 a 7.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre "Casa + Gym": lunes "Empuje + dorsal +
   bíceps" (Casa, 7 ejercicios, 20 series), martes descanso,
   miércoles "Tirón + pierna" (Gym, 8 ejercicios, 19 series)… como
   en docs/referencia/rutinas-de-ejemplo.md.
2. Abro la de 8 días: los días se llaman "Día 1" a "Día 8".
3. En "Prueba" (PR 2.7) pongo el ciclo en 7 días: pasan a llamarse
   lunes a domingo. Marco lunes y jueves como entreno, les pongo
   nombre y lugar, y guardo. Tras recargar, sigue todo.
4. Guardo "Casa + Gym" tras cambiar el subtítulo del viernes: el
   lunes sigue teniendo 7 ejercicios y 20 series.
5. Cambio algo y pulso "Rutinas" en el menú sin guardar: la app me
   avisa y puedo quedarme.
6. Cambio algo, cierro la pestaña del navegador y vuelvo a abrir la
   rutina: me ofrece "Recuperar" mis cambios.
7. Con la misma rutina abierta en dos ventanas, guardo en una y
   después en la otra: la segunda dice que se cambió desde otro
   dispositivo y no pisa nada.
8. En un móvil hago lo mismo que en el criterio 3.
```

### PR 2.9 — Editor: los ejercicios de cada día

```
TAREA: que el coach ponga los ejercicios de cada día de entreno, en
orden.
RAMA: feat/editor-ejercicios
DECISIONES: D-072, D-073, D-078 y D-080.

INCLUYE:
1. Dentro de un día de entreno, la lista de sus ejercicios en orden,
   con el total arriba ("7 ejercicios · 20 series").
2. "Añadir ejercicio" abre el buscador de ejercicios (el mismo
   buscador y los mismos filtros del PR 2.3) sin salir de la rutina.
   Lo aporta el módulo exercises por su index.ts: programs puede
   usar exercises (ARQUITECTURA §6). Se añade al test de fronteras
   ese caso permitido (estaba apuntado en "Ideas y deuda").
3. Si el ejercicio no existe: "Crear «lo escrito»", sin salir.
4. Un ejercicio recién añadido entra con 3 series sin datos.
5. "Subir" y "Bajar" para ordenar; "Quitar", con confirmación si
   tiene series con datos.
6. "Sustituir": cambia el ejercicio por otro y conserva sus series,
   su descanso y su nota (D-078). Solo ofrece ejercicios que se
   miden igual.
7. La nota del ejercicio (hasta 500 caracteres), que verá el cliente.
8. Un ejercicio archivado que ya estaba en la rutina se ve con la
   etiqueta "Archivado". En el buscador no aparecen los archivados.
9. En el formulario de un ejercicio (PR 2.4), la forma de medir y
   "unilateral" quedan bloqueadas si el ejercicio está en alguna
   rutina, con el texto "Este ejercicio ya está en una rutina. Para
   cambiarlo, duplícalo" (D-072).
10. Todo entra en "Guardar cambios" del PR 2.8.

NO INCLUYE: cambiar las series y la prescripción (PR 2.10); copiar y
duplicar (PR 2.11); superseries (PR 2.17).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.9a: lista, añadir, crear, ordenar y quitar (puntos 1 a 5 y 10).
  Criterios 1 a 4 y 8.
- 2.9b: sustituir, nota, archivados y el bloqueo de la forma de medir
  (puntos 6 a 9). Criterios 5 a 7.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre el lunes de "Casa + Gym" y ve sus 7
   ejercicios en el orden del documento de ejemplo.
2. En "Prueba", en el lunes, añado "Lat pulldown" y "Leg press"
   buscándolos. Cada uno entra con 3 series.
3. Busco "remo con goma", no existe, lo creo sin salir y queda
   añadido al día.
4. Subo el último ejercicio al primer puesto, quito otro y guardo.
   Tras recargar, el orden y la lista siguen igual.
5. Sustituyo "Lat pulldown" por "Neutral-grip lat pulldown": sigue en
   su sitio y con sus 3 series.
6. Archivo "Leg press" en Ejercicios: en "Prueba" se ve con la
   etiqueta "Archivado", y ya no sale en el buscador de la rutina.
7. En Ejercicios, abro "Remo Gironda agarre amplio": no me deja
   cambiar la forma de medir y me dice que lo duplique.
8. En un móvil hago lo mismo que en los criterios 2 y 4.
```

### PR 2.10 — Editor: series y prescripción

```
TAREA: que el coach escriba qué hay que hacer en cada ejercicio:
series, repeticiones, intensidad, carga y descanso.
RAMA: feat/editor-series
DECISIONES: D-072 y D-076.
ZONAS PROTEGIDAS: src/core/tenancy (leer y guardar el ajuste RIR o
RPE en tenants.settings).

INCLUYE:
1. Una línea por ejercicio: número de series (1 a 10), repeticiones
   fijas ("8") o en rango ("8-12"), intensidad, carga objetivo y
   descanso. Solo las series son obligatorias.
2. "Series distintas": despliega la línea y cada serie se escribe por
   separado. Se puede volver a "todas iguales" (toma la primera).
3. Intensidad: RIR (0 a 10), RPE (1 a 10, con medios) o "Al fallo".
4. El ajuste "Intensidad: RIR o RPE" en los Ajustes del coach, solo
   para el dueño. Por defecto, RIR. Cambiarlo no convierte lo ya
   escrito (D-076).
5. Según la forma de medir del ejercicio (D-072): con "tiempo" se
   escriben segundos en vez de repeticiones; con "distancia", metros.
   Con "peso corporal", la carga es el lastre.
6. La carga se escribe en la unidad del usuario (kg o lb) y se guarda
   en kg (core/lib/units).
7. El descanso se elige en minutos y segundos, con atajos (1:00,
   1:30, 2:00, 3:00).
8. Un resumen de una línea de cada ejercicio, "3 × 8-12 · RIR 1 ·
   2:00", como lógica pura en model/ con tests. Lo usarán la vista
   del cliente y la ficha.
9. Validación con Zod y los topes de D-086. Todo entra en "Guardar
   cambios".

NO INCLUYE: porcentaje del RM ni tempo (D-076); superseries (PR
2.17); que el cliente apunte nada (Fase 3).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.10a: la línea única, "series distintas", repeticiones,
  intensidad y descanso (puntos 1, 2, 3, 7, 8 y 9). Criterios 1 a 4.
- 2.10b: el ajuste RIR o RPE, la carga en kg o lb y las formas
  tiempo y distancia (puntos 4, 5 y 6). Criterios 5 a 8.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre el miércoles de "Casa + Gym".
   "Machine preacher curl" (en español, "Curl predicador en
   máquina") se lee "2 × 8-12 · RIR 1 · 2:00".
2. "Remo Gironda agarre amplio" aparece desplegado: la primera serie
   de 6-8 y las otras dos de 10-12.
3. En "Prueba" pongo un ejercicio en 4 series de 10 con 1:30 de
   descanso, guardo y, tras recargar, sigue igual.
4. Despliego ese ejercicio, cambio la última serie a "Al fallo" y
   guardo: el resumen ya no dice una sola línea para todas.
5. En Ajustes cambio a RPE: en un ejercicio nuevo se me ofrece RPE.
   Los que tenían RIR siguen diciendo RIR.
6. "Flexiones con mochila" (lunes) muestra una carga de 22 lb. Si
   cambio mi unidad a kilos, muestra 10 kg.
7. Añado "Plank" y me pide segundos, no repeticiones.
8. Intento poner 11 series y no me deja.
```

### PR 2.11 — Copiar y duplicar

```
TAREA: que el coach pueda copiar su trabajo, en pequeño y en grande.
RAMA: feat/copiar-y-duplicar
DECISIONES: D-078 y D-080.

INCLUYE:
1. Duplicar un ejercicio dentro de un día (con sus series).
2. Duplicar un día en otro día del mismo ciclo. Si el día de destino
   ya tiene ejercicios, pide confirmación antes de sustituirlos.
3. Copiar y pegar entre rutinas: "Copiar" un ejercicio o un día en
   una rutina y "Pegar" en otra. Lo copiado se guarda en el
   dispositivo y se olvida al cerrar sesión.
4. Duplicar una plantilla entera desde la lista: crea "Copia de …".
5. Las operaciones de copia son lógica pura en model/, con tests
   unitarios. Lo pegado y lo duplicado entra en "Guardar cambios".

NO INCLUYE: duplicar y copiar bloques (PR 2.16, cuando existen
varios); asignar (PR 2.13); arrastrar para reordenar (D-080).

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com, en "Prueba", duplica un ejercicio: aparece
   debajo, con las mismas series.
2. Duplico el lunes en el jueves: el jueves queda igual que el lunes,
   con su nombre, su lugar, sus ejercicios y sus series.
3. Duplico el lunes en un día que ya tiene ejercicios: me pide
   confirmación antes de sustituirlos.
4. En "Casa + Gym" copio el miércoles; abro "Prueba" y lo pego en el
   viernes. Guardo y, tras recargar, el viernes de "Prueba" tiene los
   8 ejercicios del miércoles.
5. En la lista, duplico "Casa + Gym": aparece "Copia de Casa + Gym"
   con los mismos días. Cambiar la copia no cambia la original.
6. En un móvil hago lo mismo que en los criterios 2 y 4.
```

### PR 2.12 — Base de datos: asignar

```
TAREA: las funciones con las que una rutina llega a un cliente y se
gestiona después.
RAMA: db/asignar-rutinas
DECISIONES: D-078, D-081, D-082 y D-083.
ZONAS PROTEGIDAS: supabase/.

INCLUYE (en una migración nueva):
1. Asignar una plantilla a uno o a varios clientes: cada uno recibe
   su copia completa. Se indican la fecha de inicio y el modo.
2. Crear una rutina vacía para un cliente, sin plantilla (D-078).
3. Las reglas de D-081, en la propia función:
   - Solo a clientes activos de ese negocio.
   - Con fecha de hoy o pasada: la rutina vigente del cliente queda
     terminada (pasa a "Anteriores").
   - Con fecha futura: queda como "próxima" y sustituye a la próxima
     que hubiera.
   - La rutina vigente de un cliente es la no terminada con la fecha
     de inicio más reciente que no sea futura. No hay ninguna tarea
     programada: se calcula al leer.
4. Terminar la rutina vigente y cancelar la próxima.
5. Reiniciar desde una fecha y desde un bloque (D-083).
6. Guardar la rutina de un cliente como plantilla nueva (D-078).
7. Solo el coach (owner o staff) del negocio. Cada operación deja
   constancia en audit_log, sin datos personales.
8. A un cliente dado de baja no se le puede asignar ni reiniciar
   nada. Sus rutinas se conservan (D-083).
9. Seed: Ana tiene "Casa + Gym" (calendario); Bruno, "Pecho /
   Espalda y Brazo / Pierna" (calendario); Carla, ninguna; Diego,
   "Fuerza básica" en modo lista; Elena, "Fuerza básica" como
   próxima, para dentro de 7 días; Fran (dado de baja), "Fuerza
   básica" de antes de su baja. Las fechas, relativas al día en que
   se carga el seed.
10. Tests pgTAP de cada regla, y además: un coach no puede asignar a
    un cliente de otro negocio (caso 16, por función) ni usar la
    plantilla de otro (caso 17, por función); un cliente no puede
    usar ninguna de estas funciones (caso 18); tras asignar, cada
    cliente ve solo su copia (caso 19); el cliente dado de baja no
    ve la suya.

NO INCLUYE: la regla del día saltado (Fase 3); pantallas.

SI PASA DE 300 LÍNEAS, se parte así:
- 2.12a: asignar, crear vacía y las reglas de vigente y próxima
  (puntos 1, 2, 3, 7 y 8), con sus tests y el seed.
- 2.12b: terminar, cancelar, reiniciar y guardar como plantilla
  (puntos 4, 5 y 6), con sus tests.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio, la tabla de rutinas tiene las 3 plantillas y 5 rutinas
   con cliente: Ana, Bruno, Diego, Elena y Fran.
3. La descripción del PR dice qué test cubre cada regla y cada caso
   (16, 17, 18 y 19).
4. La app arranca y se ve igual que antes de este PR.
```

### PR 2.13 — Asignar a clientes y pestaña "Asignadas"

```
TAREA: que el coach asigne una plantilla a sus clientes y vea de un
vistazo qué rutina tiene cada uno.
RAMA: feat/asignar-rutinas
DECISIONES: D-075, D-081, D-082 y D-085.

INCLUYE:
1. El cálculo del calendario, como lógica pura en model/ con tests
   unitarios: dada una rutina (bloques, ciclo y vueltas), su fecha de
   inicio, el bloque desde el que se cuenta y la fecha de hoy, dice
   en qué bloque, en qué vuelta y en qué día va, y cuándo termina
   cada bloque. Cubre desde ya: varios bloques; el bloque semanal de
   lunes a domingo con la primera semana a medias (D-075); el último
   bloque, que se repite; y una rutina que aún no ha empezado.
2. "Asignar", en una plantilla: se eligen uno o varios clientes
   activos (la lista la da core/tenancy), la fecha de inicio (hoy por
   defecto) y el modo, "Con calendario" o "Lista".
3. Antes de confirmar, el resumen: cuándo termina ("Termina el 13 de
   diciembre" o "Se repite hasta que la cambies") y, si alguno ya
   tiene rutina, el aviso "Ana ya tiene la rutina X. Pasará a
   Anteriores".
4. La pestaña "Asignadas" en /coach/programs, junto a "Plantillas":
   cada cliente activo con su rutina vigente, el bloque y la vuelta
   en los que va y cuándo termina; su rutina próxima, si la tiene; o
   "Sin rutina". Buscador por nombre de cliente.
5. Los 4 estados. Vacío: "Aún no tienes clientes".
6. En móvil el diálogo ocupa la pantalla; en escritorio, una ventana.

NO INCLUYE: la pestaña de la ficha del cliente y sus acciones (PR
2.14); lo que ve el cliente (PR 2.15); asignar desde cero, sin
plantilla (PR 2.14).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.13a: el cálculo del calendario y el diálogo de asignar (puntos 1,
  2, 3 y 6). Criterios 3 a 6.
- 2.13b: la pestaña "Asignadas" (puntos 4 y 5). Criterios 1, 2 y 7.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre "Rutinas" → "Asignadas": Ana con "Casa
   + Gym", Bruno con "Pecho / Espalda y Brazo / Pierna" y Carla "Sin
   rutina".
2. coach.norte@example.com ve a Diego con "Fuerza básica" y a Elena
   con "Fuerza básica" como próxima, con su fecha.
3. Como coach.iron, asigno "Casa + Gym" a Carla con fecha de hoy:
   Carla pasa a tener "Casa + Gym".
4. Asigno "Prueba" a Ana y a Bruno a la vez: antes de confirmar me
   avisa de que los dos ya tienen rutina. Al confirmar, los dos
   tienen "Prueba".
5. Asigno una plantilla a Carla para dentro de 10 días: aparece como
   próxima y su rutina vigente no cambia.
6. Después de asignar, cambio "Casa + Gym" (la plantilla): la rutina
   de Carla no cambia.
7. coach.iron no ve a Diego ni a Elena en ninguna parte.
```

### PR 2.14 — Ficha del cliente: pestaña "Rutina"

```
TAREA: que el coach gestione la rutina de un cliente desde su ficha.
RAMA: feat/rutina-en-la-ficha
DECISIONES: D-078, D-079, D-081, D-083 y D-085.
ZONAS PROTEGIDAS: src/core/modules (para que la ficha pinte las
pestañas que aportan los módulos; estaban previstas en el manifest y
nadie las pinta todavía).

INCLUYE:
1. El mecanismo de pestañas: la ficha del cliente (módulo clients)
   pinta las pestañas que declaran los módulos activos en su
   manifest, sin que clients importe a ningún otro módulo
   (ARQUITECTURA §5 y §6). Sustituye al texto provisional de la
   ficha.
2. La pestaña "Rutina", que aporta programs:
   - La rutina vigente: nombre, bloque y vuelta en los que va, modo,
     fecha de inicio y sus días, en lectura.
   - La próxima, si la hay, y las anteriores (solo el nombre y las
     fechas).
   - Sin rutina: "Este cliente no tiene rutina", con "Asignar una
     plantilla" y "Crear desde cero".
3. "Editar": abre el editor de los PR 2.8 a 2.11 sobre la copia de
   ese cliente. Arriba se ve de quién es ("Rutina de Ana").
4. Acciones: "Asignar una plantilla" (el diálogo del PR 2.13, con el
   cliente ya elegido), "Crear desde cero", "Reiniciar desde una
   fecha" (fecha y bloque), "Terminar", "Cancelar la próxima" y
   "Guardar como plantilla". Las destructivas piden confirmación.
5. Cliente dado de baja: se ven sus rutinas, sin ninguna acción, con
   el texto "Reactívalo para asignarle una rutina" (D-083).

NO INCLUYE: la pestaña de progreso (Fase 3); notas privadas sobre el
cliente (D-087).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.14a: el mecanismo de pestañas y la pestaña en lectura, con
  "Editar" (puntos 1, 2 y 3). Criterios 1 a 3 y 7.
- 2.14b: las acciones y el cliente dado de baja (puntos 4 y 5).
  Criterios 4 a 6.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre la ficha de Ana: la pestaña "Rutina"
   muestra "Casa + Gym", en qué vuelta va y sus días.
2. Pulso "Editar", cambio "Hip thrust" por "Glute bridge" con
   "Sustituir" y guardo. La plantilla "Casa + Gym" sigue teniendo
   "Hip thrust".
3. La ficha de Carla dice "Este cliente no tiene rutina". Con "Crear
   desde cero" le hago una rutina de un día y queda como su rutina.
4. "Guardar como plantilla" en la rutina de Ana crea una plantilla
   nueva en "Rutinas".
5. "Reiniciar desde una fecha" en la rutina de Bruno, con fecha de
   dentro de 5 días: la ficha dice que empieza ese día.
6. "Terminar" la rutina de Ana: pasa a "Anteriores" y Ana queda sin
   rutina.
7. coach.norte@example.com abre la ficha de Fran (dado de baja): ve
   su rutina y ninguna acción.
```

### PR 2.15 — El cliente ve su rutina

```
TAREA: que el cliente vea su rutina en modo lectura: qué toca hoy,
los días y cada ejercicio.
RAMA: feat/rutina-del-cliente
DECISIONES: D-074, D-082 y D-084.

INCLUYE:
1. /client/program, con "Entreno" en la barra del cliente (la primera
   entrada).
2. Con calendario: la tarjeta "Hoy toca" con el nombre del día, su
   subtítulo, su lugar y "8 ejercicios · 19 series"; o "Hoy:
   descanso". Debajo, los días del ciclo del bloque actual, con el de
   hoy marcado. El cliente puede abrir cualquier día.
3. Modo lista: los días de entreno en orden, sin fechas ni "Hoy
   toca".
4. El día: sus ejercicios en orden, cada uno con su resumen ("3 ×
   8-12 · RIR 1 · 2:00", PR 2.10) y la nota del coach.
5. El ejercicio: sus series una a una, la nota, las instrucciones y
   el botón "Ver vídeo", que abre el enlace fuera de la app (D-074).
   Las cargas, en la unidad del cliente.
6. Los nombres de los ejercicios del catálogo, en el idioma del
   cliente (D-071).
7. Estados: cargando; error con "Reintentar"; "Tu coach aún no te ha
   asignado una rutina"; "Tu rutina empieza el …" (rutina próxima o
   reiniciada con fecha futura).
8. Todo en lectura. No hay "Iniciar entreno" (Fase 3).
9. Test de extremo a extremo (flujo crítico "asignar rutina",
   AGENTS.md §6): el coach asigna una plantilla a una clienta y la
   clienta la ve al entrar.

NO INCLUYE: apuntar series, cronómetro, historial ni gráficas (Fase
3); rutinas anteriores (Fase 3); bloques futuros (D-084; la línea
"El siguiente bloque empieza el…" llega en el PR 2.16); la tarjeta
en el inicio del cliente (PR 2.18).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.15a: "Entreno" con calendario y el día (puntos 1, 2, 4, 6, 7 y
  8). Criterios 1, 2, 5, 6 y 7.
- 2.15b: el ejercicio, el modo lista y el test de extremo a extremo
  (puntos 3, 5 y 9). Criterios 3, 4 y 8.

CRITERIOS DE ACEPTACIÓN:
1. ana@example.com ve "Entreno" en su barra. Dentro, "Hoy toca" con
   el día de "Casa + Gym" que corresponde a hoy (o "Hoy: descanso" si
   es martes, jueves o domingo), y los siete días de la semana.
2. Abro el miércoles: 8 ejercicios, empezando por "Remo Gironda
   agarre amplio".
3. Abro "Remo Gironda agarre amplio": tres series, la primera de 6-8
   y las otras dos de 10-12.
4. diego@example.com (modo lista) ve sus días de entreno en orden,
   sin "Hoy toca".
5. carla@example.com ve "Tu coach aún no te ha asignado una rutina".
6. elena@example.com ve "Tu rutina empieza el …", con la fecha.
7. Ana no puede cambiar nada: no hay ningún botón de editar ni de
   apuntar.
8. bruno@example.com (libras) ve en libras la carga que el coach
   escribió; ana@example.com (kilos), en kilos.
9. Con Ana dentro, el coach le cambia un ejercicio y guarda. Cuando
   Ana vuelve a la app, ve el cambio.
```

### PR 2.16 — Varios bloques

```
TAREA: que una rutina pueda cambiar cada semana, cada mes o cada
cierto tiempo: varios bloques seguidos.
RAMA: feat/bloques
DECISIONES: D-075, D-080, D-084 y D-085.

INCLUYE:
1. En el editor, la lista de bloques de la rutina. Con un solo
   bloque no cambia nada de lo que ya había.
2. "Añadir bloque": vacío o "Duplicar el anterior". Se elige su
   duración con atajos ("1 semana", "2 semanas", "4 semanas") o
   escribiendo las vueltas (1 a 52). Se ve cuántos días son. Solo
   el último bloque puede quedar "Sin fecha de fin"; al añadir un
   bloque detrás de uno sin fin, el editor pide la duración de ese.
3. Cada bloque: nombre opcional, su ciclo y sus vueltas. "Subir" y
   "Bajar" para ordenarlos; "Quitar", con confirmación.
4. Duplicar un bloque, y copiarlo y pegarlo entre rutinas (lo que el
   PR 2.11 dejó para este).
5. Al asignar y en "Asignadas": "Bloque 2 de 4" y cuándo termina. El
   último bloque se sigue repitiendo.
6. El cliente ve solo el bloque actual y la línea "El siguiente
   bloque empieza el …" (D-084).
7. "Reiniciar desde una fecha" ya deja elegir el bloque (PR 2.14):
   se comprueba con una rutina de varios bloques.
8. El tope de 12 bloques (D-086).

NO INCLUYE: bloques que cambien solos las cargas; la regla del día
saltado (Fase 3).

SI PASA DE 300 LÍNEAS, se parte así:
- 2.16a: los bloques en el editor (puntos 1 a 4 y 8). Criterios 1 a
  4.
- 2.16b: los bloques al asignar, en "Asignadas" y para el cliente
  (puntos 5, 6 y 7). Criterios 5 a 7.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com abre "Casa + Gym": sigue viéndose como
   antes, con un solo bloque.
2. En "Prueba" pongo el primer bloque en "4 semanas" y añado un
   segundo con "Duplicar el anterior": tiene los mismos días. Le
   cambio un ejercicio y guardo.
3. Añado un tercer bloque con un ciclo de 8 días y 2 vueltas: dice
   "16 días".
4. Subo el tercer bloque al segundo puesto y, tras guardar y
   recargar, sigue ahí.
5. Asigno "Prueba" a Carla con fecha de hoy: en "Asignadas" veo
   "Bloque 1 de 3" y cuándo termina.
6. carla@example.com ve los días del primer bloque y "El siguiente
   bloque empieza el …". No ve los ejercicios del segundo.
7. Le reinicio la rutina a Carla desde hoy en el bloque 2: Carla ve
   los días del segundo bloque.
```

### PR 2.17 — Superseries

```
TAREA: que el coach pueda agrupar ejercicios que se hacen seguidos,
sin descanso entre ellos.
RAMA: feat/superseries
DECISIONES: D-077.

INCLUYE:
1. En el editor, en un ejercicio: "Agrupar con el siguiente". Dos
   ejercicios agrupados se marcan como "Superserie"; tres o más, como
   "Circuito". "Desagrupar" lo deshace.
2. Solo se agrupan ejercicios seguidos del mismo día. Al mover, quitar
   o sustituir un ejercicio, el grupo se mantiene coherente (un
   grupo de uno deja de ser grupo). Lógica pura en model/, con tests.
3. El cliente ve los ejercicios agrupados juntos, con la misma marca.
4. Duplicar y copiar (PR 2.11) conservan los grupos.

NO INCLUYE: cambios en la base de datos (el grupo existe desde el PR
2.5); un descanso propio del grupo; series por tiempo tipo EMOM o
AMRAP.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com, en "Prueba", agrupa dos ejercicios
   seguidos: quedan marcados como "Superserie". Guardo y, tras
   recargar, siguen agrupados.
2. Agrupo un tercero: la marca pasa a "Circuito".
3. Quito uno de los tres: vuelve a "Superserie". Quito otro: el que
   queda ya no está agrupado.
4. "Desagrupar" los deja sueltos y en el mismo orden.
5. La clienta que tiene esa rutina ve los dos ejercicios juntos, con
   la marca "Superserie".
```

### PR 2.18 — Inicio: avisos del coach y "Hoy toca" del cliente

```
TAREA: que el inicio de cada perfil enseñe lo importante de sus
rutinas, y cerrar la Fase 2.
RAMA: feat/inicio-con-rutinas
DECISIONES: D-084 y D-085.
ZONAS PROTEGIDAS: src/core/modules (para que un módulo pueda aportar
una tarjeta al inicio de cada perfil, igual que aporta rutas, menú y
pestañas). Si la forma del manifest cambia, se enseña al propietario
antes: el ejemplo de ARQUITECTURA §5 es orientativo.

INCLUYE:
1. El mecanismo: un módulo declara en su manifest una tarjeta para el
   inicio del coach o del cliente. Las carcasas (app/coach y
   app/client) las pintan sin importar a ningún módulo.
2. Inicio del coach, la tarjeta de avisos (D-085): clientes cuyo
   último bloque termina en los próximos 7 días o ya se está
   repitiendo, y clientes activos sin rutina. Cada línea lleva a la
   ficha de ese cliente. Sin avisos: "Todos tus clientes tienen
   rutina".
3. Inicio del cliente: la tarjeta "Hoy toca" (o "Hoy: descanso", o
   los otros estados del PR 2.15), que lleva a "Entreno".
4. Se quitan los textos provisionales de los dos inicios.
5. docs/ESTADO.md y CONTEXTO.md: la Fase 2 queda terminada, y la
   siguiente tarea es diseñar la Fase 3.

NO INCLUYE: emails ni notificaciones (P-07); nada de la Fase 3.

CRITERIOS DE ACEPTACIÓN:
1. coach.iron@example.com ve en su inicio una tarjeta con Carla "Sin
   rutina" (con el seed recién cargado). Al tocarla va a la ficha de
   Carla.
2. Asigno a Carla una rutina de un bloque de 1 semana: en el inicio
   aparece como "Termina bloque el …".
3. Le asigno a Carla "Casa + Gym" (sin fecha de fin): ya no hay
   avisos y veo "Todos tus clientes tienen rutina".
4. ana@example.com ve en su inicio la tarjeta "Hoy toca" y, al
   tocarla, llega a "Entreno".
5. carla@example.com, sin rutina, ve en su inicio "Tu coach aún no te
   ha asignado una rutina".
6. Ningún inicio dice ya "llega en la Fase 3" ni textos de ejemplo.
```

---

## 7. Fase 3 — Entreno y progreso

El diseño está decidido en `docs/DECISIONES.md` (D-115 a D-136). Son **18 PR en 5 lotes**. Se piden **en este orden y de uno en uno**, cada uno en su chat.

| Lote | PR | Qué hace | Rama | Quién | Base local | Carpetas que toca |
|---|---|---|---|---|---|---|
| 1. Cimientos | 3.1 | App de Android y tests de flujos completos en el CI | `feat/app-android` | Claude | Sí (e2e) | `android/`, `e2e/`, `.github/`, configuración raíz · hecho |
| | 3.2 | Base de datos: entrenos | `db/entrenos` | Claude | Sí | `supabase/` · hecho |
| | 3.3 | Base de datos: datos de salud, set-up y ajustes del cliente | `db/salud-y-ajustes` | Claude | Sí | `supabase/` · hecho |
| | 3.3c | Entrenos inventados en el seed | `db/seed-entrenos` | Claude | Sí | `supabase/` (seed) · hecho |
| | 3.4 | Guardado en el móvil | `feat/guardado-en-el-movil` | Claude | Sí | `src/core/native`, `src/core/modules`, `src/app`, `workouts` · hecho |
| 2. Apuntar | 3.5 | Apuntar un entreno | `feat/modulo-workouts` | Claude | Sí (e2e) | `workouts`, `programs` (tarjeta "Hoy toca"), `e2e/` · hecho |
| | 3.6 | Subida, cierre y resumen | `feat/cerrar-entreno` | Claude | Sí (e2e) | `workouts`, `src/core/native` · hecho |
| | 3.7 | Cronómetro de descanso | `feat/cronometro` | Claude | No | `workouts`, `src/core/native` · hecho (#90) |
| 3. Completar | 3.8 | Unilaterales, grupos, cambiar y saltar | `feat/entreno-completo` | Claude | No | `workouts` · hecho (#101) |
| | 3.9 | Consentimiento, peso corporal y medidas | `feat/peso-y-medidas` | Claude | Sí | `src/core/tenancy`, `src/app/client`, perfil y donde se apunten peso y medidas · hecho (3.9a #102, 3.9b #103) |
| | 3.10 | Notas del día, set-up y "¿Seguro?" | `feat/notas-y-setup` | Gemini | No | `workouts` · hecho (#105) |
| | 3.10b | Nota final del entreno (D-ideas-10) | `feat/nota-final` | Gemini | Sí (migración) | `workouts`, `supabase/` · hecho (#110) |
| | 3.11 | Historial del cliente y corregir | `feat/historial-de-entrenos` | Gemini | No | `workouts` · hecho (#106) |
| 4. El coach | 3.12 | El día saltado | `feat/dia-saltado` | Gemini | Sí | `programs`, quizá `supabase/` · hecho (#91) |
| | 3.13 | Pestaña "Entrenos" en la ficha | `feat/entrenos-en-la-ficha` | Gemini | No | `workouts` · hecho |
| | 3.14 | Actividad y avisos del coach | `feat/actividad-del-coach` | Gemini | No | `workouts`, `programs` · hecho |
| 5. Progreso | 3.15 | Módulo `progress`: historial, RM y récords | `feat/modulo-progress` | Gemini | Sí | `progress`, `supabase/` (flag) · hecho |
| | 3.16 | Gráficas | `feat/graficas` | Gemini | No | `progress`, quizá `src/core/ui` · hecho |
| | 3.17 | Minilogros, racha, niveles y logros | `feat/logros` | Gemini | Sí | `workouts` (resumen), `progress`, `supabase/` si guarda logros · hecho (#107) |
| | 3.18 | Descargar en Excel | `feat/excel` | Gemini | No | `progress` · hecho |
| | 3.19 | Series de calentamiento (D-ideas-2) | `feat/calentamiento` | Gemini | Sí (migración) | `workouts`, `progress`, `supabase/` · hecho (#111) |

"Base local": si el PR necesita `db:reset`, `db:test` o los tests e2e (además de `npm run check`). Los nombres sin ruta son módulos de `src/modules/`. Es lo previsto: si al empezar el chat ve que toca otra carpeta o necesita la base, lo dice antes de seguir (GUIA-GIT §15).

### Qué se puede hacer en paralelo (D-142, GUIA-GIT §15)

Cada chat en su worktree y su rama. Dos PR van en paralelo solo si no tocan la misma carpeta de módulo ni los mismos archivos (columna "Carpetas que toca"). Los que usan la base local pueden escribir código a la vez, pero no ejecutar `db:reset`, `db:test` ni e2e a la vez. Lo que queda, a partir de `main` del 2026-11-17:

| En serie (el segundo espera a que se fusione el primero) | Por qué |
|---|---|
| 3.5 → 3.6 → 3.7 → 3.8 → 3.10 → 3.11 | Todos cambian `workouts` |
| 3.16 → 3.18 (o al revés) → 3.17 | Cambian `progress`; el 3.17 también cambia `workouts`, así que va al final de las dos cadenas |
| 3.5 → 3.12 | Los dos cambian `programs` (la tarjeta "Hoy toca") |

| En paralelo | Con la condición de |
|---|---|
| La cadena de `workouts` (3.5 … 3.11) con 3.16 y 3.18 | Ninguna: carpetas distintas |
| 3.9 con la cadena de `workouts` | Que el 3.9 no toque `workouts`; si lo necesita, entra en la cadena |
| 3.12 con la cadena de `workouts`, desde que se fusione el 3.5 | No usar la base local a la vez (regla 3) |

Gemini fusiona sus PR cuando Claude le da el visto bueno; Claude fusiona los suyos (D-148).

### Cómo se trabaja por lotes (D-115)

Igual que en la Fase 2 (§6), salvo que no se espera al propietario: un lote empieza cuando el anterior está fusionado en `main` (D-148); unas 300 líneas de verdad por PR (no cuentan `database.types.ts` ni el proyecto `android/` generado); si va a pasar de 400, se para y se parte como dice su bloque.

| Lote | Al terminar el lote, el propietario puede… |
|---|---|
| 1 | Instalar la app en su Android, entrar como Ana y ver su rutina aunque quite el wifi |
| 2 | Hacer un entreno con el wifi apagado, cerrar la app a mitad, volver y seguir; oír el descanso con la pantalla apagada |
| 3 | Hacer un día entero de su rutina real: unilaterales, superseries, cambiar una máquina, notas, peso corporal y medidas |
| 4 | Entrar como coach y ver lo que hizo Ana, sus avisos y la regla del día saltado |
| 5 | Ver su progreso, sus gráficas, sus logros y descargar el Excel |

### Lo que dan por hecho todos los bloques

- Se abre con la cabecera de §0 y, debajo, el bloque del PR. Se termina como indica AGENTS.md §8.
- **Entrenar es solo en la app del móvil (D-116).** En la web, donde saldría "Iniciar entreno", sale "Para entrenar, abre la app en tu móvil". En desarrollo y en los tests se activa en el navegador con la variable del PR 3.1.
- **Nada se pierde (D-118):** todo lo que el cliente apunta se guarda en el móvil al instante, antes de intentar subirlo.
- **Módulos y fronteras (ARQUITECTURA §6):** `workouts` usa `programs` y `exercises`; `progress` usa `workouts` y `exercises`. `programs` **nunca** importa `workouts`: si una pantalla de `programs` necesita llevar a un entreno, usa un enlace a la ruta de `workouts` y `useFeature('workouts')` de `core/flags`, sin importar el módulo. Si algo no encaja, el agente no rompe la frontera: lo propone en el PR con el porqué (D-144).
- **Los PR de base de datos** llevan, en la misma migración, `tenant_id`, claves compuestas, permisos explícitos, RLS con políticas y su test de aislamiento en `supabase/tests/` (AGENTS.md §5). Terminan con los tipos regenerados (`npm run db:types`).
- **Zonas protegidas:** cada bloque dice cuáles toca; se repite en el apartado "Zonas protegidas" del PR.
- **Librerías:** las de D-135 están aprobadas. Si hace falta otra, se anota en D-135 con su porqué antes de instalarla y se dice en el PR.
- Textos en inglés y en español. Botones de 44 px o más; la pantalla de apuntar se usa con una mano. Toda pantalla con datos trata sus 4 estados. Coach: mismas funciones en el móvil y en el ordenador (D-085).
- Los nombres de tablas y funciones son orientativos. Lo que hace cada una, no.

Para comprobar los criterios:

- **En el ordenador**, como en la Fase 2 (§6): Docker Desktop, `npm run db:start`, `npm run db:reset` y `npm run dev`, con el registro de entrenos activado en el navegador (la variable del PR 3.1).
- **En el móvil del propietario (Android):** la app apunta a **staging**. Antes de que el propietario pruebe un lote, el agente aplica en staging las migraciones nuevas y vuelve a cargar los datos inventados (guía de `supabase/README.md`), y le pasa el archivo de la app nueva para instalarla (guía del PR 3.1).
- Usuarios inventados, contraseña `password123`: `coach.iron@example.com` (Iron Lab: **Ana**, "Casa + Gym" con calendario, en kg; **Bruno**, "Pecho / Espalda y Brazo / Pierna", ciclo de 8 días con unilaterales, en libras; **Carla**, sin rutina, en español) y `coach.norte@example.com` (Norte Strength: **Diego**, "Fuerza básica" en modo lista, con la plancha por tiempo; **Elena**, rutina próxima; **Fran**, dado de baja).
- **Cada lista de criterios parte del seed recién cargado.** "El lunes" es el día "Lunes" de "Casa + Gym": si hoy no toca, se abre ese día desde "Entreno".

---

### PR 3.1 — App de Android y tests de flujos completos en el CI

```
TAREA: que la app se pueda instalar en un móvil Android, y que los
tests de flujos completos se ejecuten en el CI.
RAMA: feat/app-android
DECISIONES: D-116, D-117 y D-135.
ZONAS PROTEGIDAS: archivos de configuración de la raíz (Capacitor,
package.json), .github/ (el CI), src/core/native y src/core/config.

INCLUYE:
1. El proyecto nativo android/ con Capacitor (@capacitor/android),
   guardado en Git, con el identificador provisional de la app
   (app.athletecore.mobile).
2. Una guía para el propietario, que no es programador: qué instalar
   una sola vez (Android Studio), cómo generar el archivo de la app
   (APK de pruebas), cómo pasarlo al móvil e instalarlo, y cómo hacer
   que la app apunte a staging. Un comando de npm para generarlo (por
   ejemplo, npm run android:build).
3. core/native: saber si estamos en la app instalada (isNativeApp) y
   si se puede registrar un entreno (canLogWorkouts): en la app, sí;
   en la web publicada, no; en desarrollo y en los tests, según una
   variable de entorno (por ejemplo VITE_ALLOW_WEB_WORKOUTS), validada
   en core/config y anotada en .env.example. Nunca activa en un build
   de producción. Tests unitarios.
4. El CI ejecuta npm run test:e2e contra Supabase local (ARQUITECTURA
   §13, punto 3), con la variable del punto 3 activada.
5. La app instalada abre, entra con los usuarios de staging y se ve
   igual que en el navegador: barra de estado, zonas seguras de la
   pantalla y el botón "atrás" de Android, que vuelve atrás.
6. Las versiones nuevas, en DECISIONES ("Versiones instaladas").

NO INCLUYE: iOS (Fase 4); publicar en Google Play (Fase 4); ninguna
pantalla de entreno; guardar nada en el móvil (PR 3.4).

SI PASA DE 300 LÍNEAS (sin contar android/ generado), se parte así:
- 3.1a: la app de Android, core/native y la guía (puntos 1, 2, 3, 5
  y 6). Criterios 1 a 4.
- 3.1b: los tests de flujos completos en el CI (punto 4). Criterio 5.

CRITERIOS DE ACEPTACIÓN:
1. Sigo la guía, instalo la app en mi Android y aparece con su icono.
2. Entro como ana@example.com (staging) y veo su inicio y "Entreno".
3. El botón "atrás" del móvil vuelve a la pantalla anterior; nada
   queda tapado por la barra de arriba ni por la de abajo.
4. En el navegador (npm run dev) todo sigue igual que antes.
5. En el PR, el CI tiene un paso de tests de flujos completos en
   verde.
```

### PR 3.2 — Base de datos: entrenos

```
TAREA: crear las tablas de los entrenos y la función que los recibe
desde el móvil.
RAMA: db/entrenos
DECISIONES: D-087, D-118, D-119, D-120, D-121, D-122, D-124 y D-125.
ZONAS PROTEGIDAS: supabase/.

INCLUYE (en una migración nueva, o dos si crece):
1. Tablas de negocio según la plantilla (tenant_id, claves
   compuestas, índices por tenant_id, updated_at):
   - El entreno: cliente, rutina, bloque, día de la rutina, fecha del
     entreno (la del último dato cambiado, en la zona del móvil),
     hora de inicio, hora del último cambio, cuándo se cerró y cómo
     (a mano, todo hecho, a las 12 horas), el dispositivo que lo tiene
     abierto y cuándo se corrigió por última vez.
   - Los ejercicios del entreno: el ejercicio hecho, su orden, su
     grupo (superserie), la COPIA de lo prescrito ese día (series,
     repeticiones, intensidad, descanso, nota del coach: D-087), si se
     saltó, si es un cambio y a qué ejercicio sustituye (D-122), y la
     nota del día (hasta 500 caracteres).
   - Las series: número, lado (derecha, izquierda o ninguno), peso en
     kg, repeticiones, segundos o metros, RIR o RPE o "al fallo", si
     es una serie de más, y cuándo se apuntó.
   - Los identificadores los crea el móvil (D-118).
2. Una función para subir un entreno entero desde el móvil (por
   ejemplo sync_workout): crea o pone al día el entreno, sus
   ejercicios y sus series de una vez; subir dos veces lo mismo no
   duplica nada; en cada serie se queda el cambio más reciente
   (D-124). Comprueba que quien sube es el cliente, activo en ese
   negocio, y que la rutina es suya. Rechaza corregir un entreno
   cerrado hace más de 7 días. Marca "Editado" si se corrige uno
   cerrado.
3. Descartar un entreno (D-119): función que lo borra, solo el
   cliente y solo si es suyo.
4. La regla del día saltado de cada rutina de cliente (D-125): "se
   pierde" (por defecto), "se recupera en el siguiente descanso" o
   "se mueve todo", y desde cuándo vale. La cambia el coach con una
   función que lo anota en audit_log.
5. Los días faltados, del lado de las rutinas (para que programs los
   lea sin importar workouts, ARQUITECTURA §6): la rutina, el día de
   la rutina y la fecha que faltó. Los apunta la app del cliente con
   una función (la fecha la da el móvil, D-105).
6. Permisos y RLS: el cliente lee sus entrenos y escribe solo con las
   funciones; el coach (owner y staff) lee los de los clientes de su
   negocio y no los escribe; un cliente dado de baja no lee ni
   escribe nada.
7. El flag "workouts", de tipo core.
8. Tests pgTAP: aislamiento (un cliente no ve los entrenos de otro;
   un coach no ve los de otro negocio; sin sesión, nada); subir dos
   veces no duplica; el cambio más reciente gana; no se corrige
   pasados 7 días; un cliente dado de baja no sube; nadie borra salvo
   "descartar"; la regla del día saltado solo la cambia el coach.

NO INCLUYE: consentimiento, peso, medidas, set-up y ajustes (PR 3.3);
ninguna pantalla.

SI PASA DE 300 LÍNEAS, se parte así:
- 3.2a: las tres tablas, la función de subir, descartar, el flag y
  sus tests (puntos 1, 2, 3, 6, 7 y 8). Criterios 1 a 3.
- 3.2b: la regla del día saltado y los días faltados, con sus tests
  (puntos 4 y 5). Criterio 4.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. En Studio existen las tablas, vacías y con el candado de RLS.
3. La descripción del PR dice qué test cubre cada regla del punto 8.
4. La app arranca y se ve igual que antes de este PR.
```

### PR 3.3 — Base de datos: datos de salud, set-up y ajustes del cliente

```
TAREA: crear lo que guarda el consentimiento, el peso, las medidas,
el set-up de cada ejercicio y los ajustes de entreno del cliente.
RAMA: db/salud-y-ajustes
DECISIONES: D-120, D-122, D-123, D-126, D-127 y D-130.
ZONAS PROTEGIDAS: supabase/.

INCLUYE:
1. Consentimiento de datos de salud, por espacio (cliente y negocio):
   si lo dio, cuándo y qué versión del texto, y cuándo lo retiró.
   Funciones para darlo y para retirarlo; retirarlo borra el peso,
   las medidas y el texto de las notas del día de ese espacio
   (D-126). Queda en audit_log, sin datos de salud.
2. Peso corporal: fecha y peso en kg. Medidas: fecha, cuál (lista
   cerrada de D-127, con lado en brazo, muslo y gemelo) y valor en
   cm. Solo se escriben con el consentimiento dado (lo comprueba la
   base de datos). Las notas del día del PR 3.2, igual: sin
   consentimiento, se rechazan.
3. Set-up del cliente: uno por cliente y ejercicio (hasta 500
   caracteres), compartido entre rutinas (D-122).
4. Ajustes de entreno del cliente, de la persona y no del negocio
   (en profiles): descanso por defecto (2:00), arrancar el descanso
   solo, sonido, vibración y cómo funciona "Igual" (D-120 y D-123).
5. El interruptor de logros del negocio (D-130) en tenants.settings,
   activado por defecto.
6. Permisos y RLS: el cliente lee y escribe lo suyo; el coach lee el
   peso, las medidas y el set-up de sus clientes (lo de salud, solo
   con consentimiento) y no los escribe; nadie más.
7. Tests pgTAP: aislamiento de cada tabla; sin consentimiento no se
   escribe peso, medidas ni notas; retirarlo borra; el coach no
   escribe; un cliente dado de baja no lee nada.

NO INCLUYE: pantallas (PR 3.7, 3.9 y 3.10).

SI PASA DE 300 LÍNEAS, se parte así:
- 3.3a: consentimiento, peso y medidas (puntos 1 y 2, con sus tests).
- 3.3b: set-up, ajustes y el interruptor (puntos 3 a 5, con sus
  tests).

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. La descripción del PR dice qué test cubre cada regla del punto 7.
3. La app arranca y se ve igual que antes de este PR.
```

### PR 3.3c — Entrenos inventados en el seed

```
TAREA: añadir al seed entrenos inventados para que las pantallas del
coach y del progreso tengan datos que enseñar.
RAMA: db/seed-entrenos
QUIÉN: Claude. Salió del bloque del 3.3, que ya estaba hecho (D-142).
DECISIONES: D-138 y D-139.
ZONAS PROTEGIDAS: supabase/.

INCLUYE:
1. Entrenos inventados en el seed para Ana, Bruno y Diego: varias
   semanas, con algún récord y algún día saltado, para que los PR de
   Gemini (3.12 a 3.18) tengan datos que enseñar.

NO INCLUYE: tablas, funciones ni pantallas nuevas.

CRITERIOS DE ACEPTACIÓN:
1. npm run db:reset y npm run db:test terminan sin errores.
2. Los tests de flujos completos siguen en verde.
3. Solo datos inventados.
```

### PR 3.4 — Guardado en el móvil

```
TAREA: que la app guarde en el teléfono lo necesario para entrenar
sin cobertura, y una cola de lo pendiente de subir.
RAMA: feat/guardado-en-el-movil
DECISIONES: D-116, D-118 y D-135.
ZONAS PROTEGIDAS: src/core/native (envoltorio del almacén del
teléfono, @capacitor/preferences, y de @capacitor/app para saber
cuándo se vuelve a la app) y src/core/auth si cerrar sesión tiene que
avisar de lo pendiente.

INCLUYE:
1. El módulo workouts (npm run new:module workouts), con su README y
   su manifest, todavía sin pantallas.
2. Un almacén en el móvil: guardar, leer y borrar, validado con Zod
   al leer. En el navegador (desarrollo y tests), el del navegador.
3. Al abrir la app o volver a ella con conexión: se descarga la
   rutina vigente entera y, de cada ejercicio, lo de la vez anterior
   (D-120: mismo día de la rutina; si no, cualquier día). Sin
   conexión, se usa lo guardado.
4. La cola de subida: lo pendiente se sube solo al haber conexión,
   en orden, y se reintenta si falla. Si la base de datos lo rechaza
   porque el cliente ya no tiene acceso, se avisa (D-118) y se
   registra el error sin datos personales.
5. Cerrar sesión con algo pendiente pregunta antes (D-118).
6. Tests unitarios de la cola (sube, reintenta, no duplica, rechazo).

NO INCLUYE: pantallas de entreno (PR 3.5); el cronómetro (PR 3.7).

CRITERIOS DE ACEPTACIÓN:
1. En el móvil, entro como Ana con wifi. Quito el wifi y los datos,
   cierro la app (quitándola de la multitarea) y la abro: veo su
   rutina y el día de hoy.
2. Lo mismo apagando el móvil del todo y encendiéndolo.
3. En el navegador, todo sigue igual que antes.
```

### PR 3.5 — Apuntar un entreno

```
TAREA: que el cliente empiece un entreno y apunte sus series, en la
app del móvil.
RAMA: feat/modulo-workouts
DECISIONES: D-116, D-119 y D-120.
ZONAS PROTEGIDAS: ninguna. Si la tarjeta del inicio necesita algo
nuevo de src/core/modules, se enseña antes al propietario.

INCLUYE:
1. "Iniciar entreno" en la tarjeta "Hoy toca" del inicio del cliente,
   que pasa a ser de workouts (usa el cálculo de programs por su
   index; la de programs se quita), y en cada día de "Entreno" (un
   enlace a la ruta de workouts, sin importarlo). En la web: "Para
   entrenar, abre la app en tu móvil".
2. El resumen del día: sus ejercicios con su anillo de series hechas
   ("1/3"), el total ("6/20 series") y "Terminar entreno" (el cierre
   completo llega en el PR 3.6).
3. Un ejercicio por pantalla: nombre, "Ejercicio 3 de 7" con la fila
   de puntos, deslizar al siguiente, y sus series.
4. Cada serie: peso, repeticiones e intensidad (RIR o RPE según el
   negocio, y "F" al fallo) con − y + grandes y teclado al tocar el
   número; los pasos de D-120. Ejercicios de tiempo, en segundos; de
   distancia, en metros. Peso en la unidad del cliente.
5. En gris, lo de la vez anterior (D-120). La serie se ilumina con el
   color de la marca al cambiar un dato o al pulsar "Igual";
   tocándola, se desmarca. Sin botón "Marcar serie hecha".
6. "Igual" con la forma por defecto de D-120 (el ajuste llega en el
   PR 3.7). "+ Serie".
7. Cada cambio se guarda en el móvil al instante (PR 3.4) y va a la
   cola de subida.
8. Con un entreno abierto, abrir la app lleva directo al ejercicio
   que toca (D-119). Un solo entreno abierto a la vez.
9. Test de extremo a extremo (flujo crítico "registrar entreno",
   AGENTS.md §6): Ana inicia el lunes, apunta 3 series y las sigue
   viendo al recargar.

NO INCLUYE: cierre automático, resumen final y "Descartar" (PR 3.6);
cronómetro (PR 3.7); unilaterales, grupos, cambiar y saltar (PR 3.8);
notas y set-up (PR 3.10).

SI PASA DE 300 LÍNEAS, se parte así:
- 3.5a: iniciar, el resumen del día, la pantalla del ejercicio y las
  series con − y + y teclado (puntos 1 a 4 y 7). Criterios 1 a 3.
- 3.5b: el gris, iluminar, "Igual", "+ Serie", ir directo y el test
  (puntos 5, 6, 8 y 9). Criterios 4 a 7.

CRITERIOS DE ACEPTACIÓN:
1. En el móvil, como Ana, "Hoy toca" tiene "Iniciar entreno". En la
   web, en su lugar, "Para entrenar, abre la app en tu móvil".
2. Inicio el lunes: veo sus 7 ejercicios y "0/20 series". Entro en
   "Flexiones con mochila": "Ejercicio 1 de 7" y tres series.
3. Pongo 10 kg de lastre con + y 12 repeticiones con el teclado: la
   serie 1 se ilumina. El resumen dice "1/20".
4. Toco la serie iluminada: se apaga.
5. Entro como Bruno: los pesos salen en libras.
6. Cierro la app a mitad y la abro: estoy en el mismo ejercicio, con
   lo apuntado.
7. La siguiente vez que hago el lunes, en la serie 1 veo en gris
   "10 × 12" y "Igual" lo copia.
```

### PR 3.6 — Subida, cierre y resumen

```
TAREA: que un entreno se cierre y se suba solo, sin perder nada.
RAMA: feat/cerrar-entreno
DECISIONES: D-118, D-119 y D-124.
ZONAS PROTEGIDAS: src/core/native (notificación local del
recordatorio de las 6 horas, @capacitor/local-notifications).

INCLUYE:
1. Se cierra solo cuando todas las series de todos los ejercicios
   están hechas o el ejercicio está saltado; "Terminar entreno" a
   mano; "Descartar entreno" con confirmación. Uno sin series hechas
   no se guarda.
2. El resumen final: duración, series hechas y ejercicios (los
   récords y los minilogros se añaden en los PR 3.15 y 3.17).
3. La fecha del entreno es la del último dato cambiado (D-119).
4. A las 6 horas de la última serie, recordatorio en el móvil
   (notificación local, también sin cobertura). A las 12 horas sin
   tocarlo, se cierra solo y al abrir la app sale "Guardamos tu
   entreno del lunes".
5. "Pendiente de subir" a la vista mientras haya algo en la cola.
6. Dos móviles (D-124): "Este entreno está abierto en otro
   dispositivo" y "Seguir aquí".
7. Si el coach cambió la rutina, el entreno empezado sigue con la
   suya (D-124).

NO INCLUYE: el cronómetro (PR 3.7); el historial y corregir (PR 3.11).

CRITERIOS DE ACEPTACIÓN:
1. Con el wifi y los datos apagados, como Ana, inicio el lunes,
   apunto 3 series, cierro la app y la abro: siguen ahí. Enciendo el
   wifi: "Pendiente de subir" desaparece, y en Studio está el
   entreno.
2. Apunto todas las series del lunes: el entreno se cierra solo y veo
   el resumen.
3. Empiezo otro, apunto una serie y no lo toco: a las 6 horas me
   llega el recordatorio (el PR explica cómo acortar el tiempo para
   probarlo).
4. Un entreno que empiezo un día y cierro al siguiente queda con la
   fecha del día en que apunté la última serie.
5. Con un entreno abierto, el coach cambia la rutina y guarda: el
   entreno sigue igual; el siguiente ya trae el cambio.
6. "Descartar entreno" lo borra tras confirmar.
```

### PR 3.7 — Cronómetro de descanso

```
TAREA: el cronómetro de descanso, siempre a la vista, con aviso al
terminar aunque la pantalla esté apagada.
RAMA: feat/cronometro
DECISIONES: D-120, D-123 y D-135.
ZONAS PROTEGIDAS: src/core/native (notificación local y vibración,
@capacitor/local-notifications y @capacitor/haptics).

INCLUYE:
1. Arranca solo con el primer cambio de una serie o con "Igual";
   corregir esa serie no lo reinicia.
2. El descanso: el del coach en ese ejercicio; si no hay, el del
   cliente (2:00 de partida); el cambio a mano vale solo para ese
   entreno.
3. Barra fija en todas las pantallas del entreno: tiempo que queda,
   pausar, parar, saltar, +15 s y −15 s, y atajos (1:00, 1:30, 2:00,
   3:00).
4. Al llegar a cero: sonido corto, vibración y notificación, también
   con la pantalla apagada o en otra app. La cuenta se calcula con la
   hora de inicio: al volver a la app, es correcta.
5. Perfil → "Entreno" (ajustes del PR 3.3): descanso por defecto,
   arrancar el descanso solo, sonido, vibración y cómo funciona
   "Igual" (D-120).
6. Tests unitarios del cálculo del tiempo y del descanso que toca.

NO INCLUYE: el cronómetro en superseries y unilaterales (PR 3.8).

CRITERIOS DE ACEPTACIÓN:
1. Como Ana, apunto una serie: arranca el descanso de 2:00 (el del
   coach) y lo sigo viendo en la barra al pasar a otro ejercicio.
2. Bloqueo el móvil: al llegar a cero suena, vibra y sale la
   notificación.
3. Con música puesta, se oye el aviso. El PR dice si el sistema baja
   la música un momento; si no lo hace, queda anotado como mejora.
4. Lo cambio a mano a 3:00 en ese entreno; en el siguiente vuelve a
   2:00 y la rutina del coach no ha cambiado.
5. En el Perfil apago "Arrancar el descanso solo": al apuntar ya no
   arranca; lo arranco a mano desde la barra.
6. Cambio "Igual" a "copiar la serie anterior de hoy": en la serie 2,
   "Igual" copia la serie 1 de hoy.
```

### PR 3.8 — Unilaterales, grupos, cambiar y saltar

```
TAREA: que se pueda apuntar cualquier ejercicio de una rutina real.
RAMA: feat/entreno-completo
DECISIONES: D-121 y D-122.

INCLUYE:
1. Unilaterales: derecha e izquierda en cada serie, cada una con su
   peso, repeticiones e intensidad; "Igual" copia los dos lados; el
   descanso arranca cuando están los dos.
2. Superseries y circuitos (D-113): al apuntar una serie, la app pasa
   al siguiente del grupo en la misma serie; el descanso arranca al
   acabar la ronda. La marca "Superserie · 1 de 2" a la vista.
3. "Cambiar ejercicio": buscador de los ejercicios del negocio
   (ExercisePicker de exercises), solo para hoy; lo apuntado cuenta
   para el ejercicio hecho; se ve "Cambiado por …".
4. "Saltar ejercicio" y deshacerlo.

NO INCLUYE: avisar al coach de los cambios (PR 3.14).

CRITERIOS DE ACEPTACIÓN:
1. Como Bruno, en "Curl banco Scott unilateral" apunto derecha 30 × 9
   e izquierda 30 × 8; el descanso arranca al apuntar la izquierda.
2. Con dos ejercicios del lunes de Ana agrupados (desde el editor):
   tras la serie 1 del primero paso solo al segundo, y el descanso
   arranca tras él.
3. En Ana, cambio un ejercicio por otro y apunto: el resumen dice
   "Cambiado por …", y la vez siguiente el gris del original sigue
   siendo el de antes.
4. Salto un ejercicio y apunto todo lo demás: el entreno se cierra
   solo.
5. Como Diego, la plancha pide segundos.
```

### PR 3.9 — Consentimiento, peso corporal y medidas

```
TAREA: pedir el consentimiento de datos de salud y que el cliente
apunte su peso y sus medidas.
RAMA: feat/peso-y-medidas
DECISIONES: D-116, D-126 y D-127.
ZONAS PROTEGIDAS: src/core/tenancy (el consentimiento es de cada
espacio y lo usan varios módulos: por ejemplo useHealthConsent) y
src/app/client si la ventana sale al entrar en el espacio.

INCLUYE:
1. La ventana del consentimiento, con el texto en borrador de D-126,
   al entrar por primera vez en el espacio de un coach (también a los
   clientes que ya existen). "Acepto" y "Ahora no". Con "Ahora no", se
   vuelve a pedir al intentar apuntar peso, medidas o notas.
2. Perfil → "Datos de salud": ver si está dado, darlo y retirarlo
   (con confirmación: borra peso, medidas y notas de ese espacio).
3. Peso corporal: en el inicio del cliente, el último ("85 kg ·
   apuntado el 16 nov"), "Actualizar" e historial. En la app y en la
   web. En la unidad del cliente.
4. Medidas: la lista de D-127, apuntar las que quiera con fecha, y su
   historial. En cm o pulgadas.
5. Lastre: con consentimiento y peso apuntado, el ejercicio de peso
   corporal enseña "Lastre 10 · Total 95 kg" (D-127).
6. Los datos los lleva workouts (los necesita para el total con
   lastre; progress los leerá por su index, ARQUITECTURA §6).

NO INCLUYE: las gráficas de peso y medidas (PR 3.16); lo que ve el
coach (PR 3.13).

SI PASA DE 300 LÍNEAS, se parte así:
- 3.9a: consentimiento y peso corporal (puntos 1, 2, 3, 5 y 6).
  Criterios 1, 2, 4 y 5.
- 3.9b: medidas (punto 4). Criterio 3.

CRITERIOS DE ACEPTACIÓN:
1. Entro como Ana: sale la ventana del consentimiento. Con "Ahora
   no", al ir a apuntar mi peso me lo vuelve a pedir.
2. Acepto, apunto 85 kg y en "Flexiones con mochila" veo "Total 95
   kg" con 10 de lastre.
3. Apunto cintura 82 cm y brazo derecho 38: salen en su historial.
4. En la web, como Ana, apunto mi peso: funciona.
5. Retiro el consentimiento: tras confirmar, el peso y las medidas
   desaparecen y el lastre vuelve a salir solo.
```

### PR 3.10 — Notas del día, set-up y "¿Seguro?"

```
TAREA: las notas del día, el set-up de cada ejercicio y el aviso de
un peso que no cuadra.
RAMA: feat/notas-y-setup
DECISIONES: D-120, D-122 y D-126.

INCLUYE:
1. Nota del día en cada ejercicio del entreno (abajo, hasta 500
   caracteres). Sin consentimiento, lo pide.
2. Set-up del cliente en cada ejercicio, compartido entre rutinas:
   se escribe y se guarda desde el entreno ("Asiento 2 · Agarre
   línea 3").
3. En el mismo sitio, lo del coach: las instrucciones del ejercicio y
   su nota en la rutina.
4. "¿Seguro?" si el peso cambia más de un 50 % respecto a la vez
   anterior (D-120).
5. Todo se guarda en el móvil y se sube como el resto (D-118).

CRITERIOS DE ACEPTACIÓN:
1. En "Remo Gironda agarre amplio" escribo el set-up "Asiento 2"; si
   el coach pone ese ejercicio en otro día, sale el mismo set-up.
2. Escribo la nota "Dolor de hombro": queda en ese entreno y no en el
   siguiente.
3. Veo la nota del coach y las instrucciones del ejercicio.
4. Con 35 kg la vez anterior, escribo 5.9: sale "¿Seguro? La vez
   anterior fueron 35 kg".
5. Sin wifi, escribo una nota y el set-up, cierro la app y la abro:
   siguen ahí.
```

### PR 3.11 — Historial del cliente y corregir

```
TAREA: que el cliente vea sus entrenos y corrija uno durante 7 días.
RAMA: feat/historial-de-entrenos
DECISIONES: D-116, D-124 y D-129.

INCLUYE:
1. "Mis entrenos": del más nuevo al más viejo, con fecha, día de la
   rutina, series hechas y las marcas "Editado" y "Pendiente de
   subir". En la app y en la web (en la web, solo lectura).
2. Un entreno: cada ejercicio con sus series como "45×8(1) /
   45×7(1)", "(F)" al fallo, los lados en los unilaterales, la nota,
   lo cambiado y lo saltado.
3. "Corregir", en la app, durante 7 días desde que se cerró. Después,
   solo lectura. La corrección se guarda en el móvil y se sube.
4. Los entrenos de rutinas anteriores salen con el nombre de su
   rutina.

CRITERIOS DE ACEPTACIÓN:
1. Como Ana, tras dos entrenos, los veo en "Mis entrenos" con sus
   series en formato "10×12(1)".
2. Corrijo un peso del entreno de ayer: queda con "Editado".
3. En la web veo mis entrenos, pero no puedo corregirlos.
4. Un entreno de hace más de 7 días (el agente lo prepara en el seed)
   no tiene "Corregir".
```

### PR 3.12 — El día saltado

```
TAREA: aplicar la regla del día saltado que elija el coach para cada
cliente.
RAMA: feat/dia-saltado
DECISIONES: D-082, D-105 y D-125.

INCLUYE:
1. La lógica pura en programs/model (el calendario con días faltados
   y las tres reglas), con tests unitarios de cada una: "se pierde",
   "se recupera en el siguiente descanso" (por orden si hay varios) y
   "se mueve todo" (también el fin de cada bloque). Una rutina
   próxima empieza en su fecha.
2. La app del cliente, al abrirse, apunta los días faltados desde la
   última vez (función del PR 3.2), con la fecha del móvil.
3. "Hoy toca" y "Entreno" usan la regla: "Hoy toca: Lunes
   (recuperar)"; "Lunes, hecho el martes".
4. Modo lista: el bloque avanza por entrenos hechos (D-125).
5. El coach elige la regla en la pestaña "Rutina" de la ficha, con una
   línea que explica cada una. "Asignadas" y los avisos usan las
   fechas movidas.

CRITERIOS DE ACEPTACIÓN (el PR explica cómo simular días para
probarlo):
1. Ana con "Se pierde": sin entrenar el lunes, el martes es
   descanso, y el lunes sale como faltado.
2. Cambio a Ana a "Se recupera": tras faltar el lunes, el martes
   (descanso) sale "Hoy toca: Lunes (recuperar)".
3. Cambio a Bruno a "Se mueve todo": tras faltar un día, su ciclo de
   8 días se mueve uno, y en "Asignadas" su bloque termina un día más
   tarde.
4. Diego (lista): el bloque avanza al completar sus entrenos, no por
   fechas.
```

### PR 3.13 — Pestaña "Entrenos" en la ficha del cliente

```
TAREA: que el coach vea los entrenos, el peso y las medidas de cada
cliente.
RAMA: feat/entrenos-en-la-ficha
DECISIONES: D-124, D-126, D-127 y D-128.

INCLUYE:
1. Pestaña "Entrenos" en la ficha (la aporta workouts por su
   manifest, D-109): lista con fecha, día, series hechas y las marcas
   "En curso", "Editado" y "Faltado".
2. Un entreno por dentro: series como en el Excel, flecha frente a la
   vez anterior, notas del día, set-up, cambiado y saltado, duración.
3. Peso corporal y medidas del cliente si dio el consentimiento; si
   no, "Tu cliente no ha dado permiso para compartir sus datos de
   salud".
4. Móvil y ordenador, con las mismas funciones.

CRITERIOS DE ACEPTACIÓN:
1. Ana hace un entreno; como coach.iron, en su ficha → "Entrenos", lo
   veo con sus series y su nota.
2. Un entreno a medias de Ana, ya subido, sale "En curso".
3. Veo su peso (85 kg) y sus medidas.
4. Bruno no ha dado el consentimiento: sale el aviso y no veo nada de
   salud.
5. coach.norte no puede ver nada de Ana (lo garantiza el RLS).
```

### PR 3.14 — Actividad y avisos del coach

```
TAREA: que el coach se entere de un vistazo de lo que hace cada
cliente.
RAMA: feat/actividad-del-coach
DECISIONES: D-114 y D-128.

INCLUYE:
1. Tarjeta "Actividad" en el inicio del coach (homeCards): lo último
   arriba, "Ana terminó Lunes · 2 récords · cambió 1 ejercicio · 1
   nota"; lo no abierto, marcado (lo abierto se recuerda en el
   dispositivo del coach). Cada línea lleva al entreno.
2. Avisos: "Sin entrenar desde hace 7 días" y "Cambió Press
   horizontal 3 veces en 4 semanas", con enlace a la ficha.
3. Sin actividad: "Aún no hay entrenos de tus clientes".

CRITERIOS DE ACEPTACIÓN:
1. Ana termina un entreno: en el inicio del coach sale arriba, marcado
   como nuevo; al abrirlo deja de estarlo.
2. Un cliente sin entrenos desde hace más de 7 días (el seed lo
   prepara) sale en los avisos.
3. Ana cambia el mismo ejercicio en 3 entrenos: sale el aviso.
```

### PR 3.15 — Módulo progress: historial, RM y récords

```
TAREA: el progreso de cada ejercicio, para el cliente y para el
coach.
RAMA: feat/modulo-progress
DECISIONES: D-129.

INCLUYE:
1. El módulo progress (npm run new:module progress), con "Progreso"
   en la barra del cliente (/client/progress) y la pestaña "Progreso"
   en la ficha del cliente.
2. Los ejercicios hechos, agrupados por rutina (también las
   anteriores), con el último y el récord.
3. El historial de cada ejercicio en texto: "DIA 1: 45×8(1) /
   45×7(1)", con fecha y la marca de nota.
4. RM estimado (Epley sumando el RIR; con RPE, RIR = 10 − RPE; no con
   más de 12) y récords (peso máximo y RM). Si el resumen del entreno
   también los usa, la lógica vive en workouts/model y progress la
   toma por su index. Tests unitarios.
5. Los récords salen en el resumen del entreno (PR 3.6) y en la
   tarjeta de actividad del coach (PR 3.14).

CRITERIOS DE ACEPTACIÓN:
1. Ana, tras 3 entrenos del lunes, ve en "Progreso" sus ejercicios, y
   en "Flexiones con mochila" su historial "DIA 1 … DIA 3".
2. 50 × 6 (RIR 0) da un RM estimado de 60 kg; 80 × 8 (RIR 2), 106,7.
3. Bato un peso máximo: el resumen del entreno dice "Récord".
4. El coach ve lo mismo en la pestaña "Progreso" de Ana.
```

### PR 3.16 — Gráficas

```
TAREA: las gráficas del progreso, sin librería.
RAMA: feat/graficas
DECISIONES: D-127, D-129 y D-135.
ZONAS PROTEGIDAS: src/core/ui si la gráfica la usan dos módulos
(progress y workouts, para el peso corporal).

INCLUYE:
1. Una gráfica de línea propia (SVG): tocar o deslizar enseña el
   valor; colores de la marca.
2. Por ejercicio: peso máximo, RM estimado, volumen y repeticiones,
   con último, récord y % de progreso por RM (D-129). Periodo: 4
   semanas, 3 meses o todo.
3. Peso corporal y cada medida, con su gráfica.
4. Debajo de la gráfica, el entreno elegido con sus series y su nota.

CRITERIOS DE ACEPTACIÓN:
1. Ana ve la gráfica de RM de un ejercicio con 3 entrenos; tocando un
   punto, su valor y su fecha.
2. El % de progreso cambia al pasar de "4 semanas" a "Todo".
3. Ve la gráfica de su peso corporal.
4. En el móvil y en el ordenador se ve bien.
```

### PR 3.17 — Minilogros, racha, niveles y logros

```
TAREA: lo que motiva al cliente a seguir.
RAMA: feat/logros
DECISIONES: D-130.

INCLUYE:
1. Minilogro al apuntar una serie que mejora la misma serie de la vez
   anterior (D-130), y la cuenta en el resumen del entreno.
2. Racha de semanas completas (D-130), en el inicio del cliente, con
   la semana (L a D) marcando lo hecho.
3. Niveles por entrenos terminados: 1 Novato (0), 2 Constante (5), 3
   Comprometido (10), 4 Disciplinado (25), 5 Fuerte (50), 6 Imparable
   (100), 7 Leyenda (200). Nombres provisionales.
4. Logros (18): primer entreno; primera semana completa; 10, 25, 50,
   100 y 200 entrenos; primer récord; 10 y 50 récords; 4, 12 y 26
   semanas seguidas; primer minilogro; 100 minilogros; primer peso
   corporal apuntado; primer entreno de más de 60 minutos; un mes sin
   faltar ningún día. Con su icono, y bloqueados los que faltan.
5. El interruptor del coach: Ajustes → "Entrenamiento" → "Logros y
   motivación". Apagado, no sale nada de esto.
6. Todo se calcula a partir de los entrenos. Tests unitarios.

CRITERIOS DE ACEPTACIÓN:
1. Ana hizo 80 × 12 la vez anterior; hoy apunta 80 × 13: sale un
   minilogro.
2. Ana completa los 4 días de su semana: su racha sube a 1 y gana
   "Primera semana completa".
3. Tras su primer entreno, "Primer entreno" desbloqueado y nivel 1.
4. El coach apaga los logros: Ana no ve nada de esto.
```

### PR 3.18 — Descargar en Excel

```
TAREA: descargar los entrenos en Excel, con el formato de la app de
apuntes del propietario. Cierra la Fase 3.
RAMA: feat/excel
DECISIONES: D-131 y D-135.

INCLUYE:
1. "Descargar Excel" en "Progreso" del cliente y en la ficha del
   cliente para el coach. En la app (se comparte o se guarda con el
   menú del móvil) y en la web (se descarga).
2. Hoja "Día a día": fecha · rutina · día; cada ejercicio con sus
   series "45X8(1)" y su nota.
3. Una hoja por rutina: cada ejercicio con sus entrenos (día, fecha,
   series y nota).
4. Hoja "Peso corporal", si hay consentimiento.
5. Librería write-excel-file (D-135).
6. docs/ESTADO.md y CONTEXTO.md: la Fase 3 queda terminada.

CRITERIOS DE ACEPTACIÓN:
1. Como Ana, descargo el Excel y lo abro: "Día a día", una hoja por
   rutina y "Peso corporal", como en la app de apuntes.
2. Como coach.iron, descargo el de Ana desde su ficha.
3. Sin consentimiento, no hay hoja de peso.
```

---

## 8. Fase 4 — Pilotos

El diseño y sus decisiones están en `docs/cambios/fase-4-diseno.md` (D-fase4-1 a D-fase4-20). Son **14 PR que se lanzan hoy**, todos de **Claude**, más 2 bloqueados por tareas del propietario. Nada de esta fase toca producción.

| Lote | PR | Qué hace | Rama | Quién | Base local | Carpetas que toca | Crítico D-148 |
|---|---|---|---|---|---|---|---|
| 1. Preparar | 4.1 | Avisos de errores con Sentry | `feat/avisos-de-errores` | Claude | No | `src/core/lib`, `src/core/config`, `src/main.tsx`, `package.json`, `.env.example` · hecho (#120) | No |
| | 4.2 | Web en Cloudflare Pages | `feat/web-cloudflare` | Claude | No | `public/`, `docs/referencia/` (guía nueva) · hecho (#114) | No |
| 2. Tus datos | 4.3a | BD: dejar a un coach y borrar los datos de un cliente dado de baja | `db/dejar-y-borrar-cliente` | Claude | Sí | `supabase/` · hecho (#113) | **Sí**, OK en D-fase4-1 |
| | 4.3b | BD: borrar la cuenta y descargar los propios datos | `db/borrar-cuenta-y-exportar` | Claude | Sí | `supabase/` · hecho (#116) | **Sí**, OK en D-fase4-1 |
| | 4.4a | Pantallas: dejar a un coach y borrar datos para siempre | `feat/dejar-y-borrar-cliente` | Claude | Sí (e2e) | `clients`, `src/app`, `src/core/tenancy`, `src/core/i18n/locales`, `e2e/` · hecho (#118) | **Sí**, OK en D-fase4-1 |
| | 4.4b | Pantallas: borrar mi cuenta y descargar mis datos | `feat/borrar-cuenta-y-exportar` | Claude | Sí (e2e) | `src/app`, `src/core/auth`, `src/core/i18n/locales`, `e2e/` · hecho (#119) | **Sí**, OK en D-fase4-1 |
| 3. Móvil | 4.5a | Proyecto de iOS y su compilación en la nube | `feat/app-ios` | Claude | No | `ios/`, `capacitor.config.ts`, `package.json`, `.github/workflows/ios.yml`, `docs/referencia/` · hecho (#121) | No |
| | 4.5b | Subir a TestFlight desde GitHub | `feat/ios-testflight` | Claude | No | `.github/workflows/ios-testflight.yml`, `ios/` (opciones de exportación), `docs/referencia/` · hecho (#124) | No |
| | 4.6 | Android para Google Play (AAB firmado) | `feat/android-play` | Claude | No | `android/`, `scripts/`, `package.json`, `.gitignore`, `docs/referencia/` · hecho (#117) | No |
| | 4.7 | Enlaces que abren la app | `feat/enlaces-a-la-app` | Claude | No | `src/core/native`, `src/app` (raíz y `/join`), `src/core/i18n/locales`, `android/`, `ios/`, `docs/referencia/` · hecho (#126) | No |
| 4. Legal y tiendas | 4.8 | Textos legales v2 y página "Borrar tu cuenta" | `feat/legal-v2` | Claude | No | `src/app/public`, `src/app/router.tsx`, `src/core/i18n/locales`, `src/core/config`, `.env.example`, `docs/referencia/` · hecho (#122) | No |
| | 4.9 | Fichas de tienda, formularios de privacidad y guía de pilotos | `docs/tiendas-y-pilotos` | Claude | No | `docs/referencia/` · hecho (#115) | No |
| 5. Cierre | 4.10 | Staging: migraciones de la Fase 4 | `docs/staging-fase-4` | Claude | No (staging) | Solo `docs/cambios/` · hecho (#128) | **Sí**, OK en D-fase4-1 |
| | 4.11 | Resumen de la Fase 4 | `docs/resumen-fase-4` | Claude | No | `CONTEXTO.md`, `docs/ESTADO.md`, marcas de §8 · hecho (#129) | No |
| Bloqueados | 4.12 | Entrar con Google y con Apple (D-047) | `feat/login-social` | Claude | Sí (e2e) | `src/core/auth`, `src/app/public`, `supabase/config.toml` | No · espera P4-6 y P4-8 |
| | 4.13 | Enlaces `https` a la app y entrar con enlace por email (D-039, D-051) | `feat/enlaces-https` | Claude | No | `public/.well-known`, `android/`, `ios/`, `supabase/templates` | No · espera P4-3, P4-5 y P4-6 |

"Base local": si el PR necesita `db:reset`, `db:test` o los tests e2e. Los nombres sin ruta son módulos de `src/modules/`. "Crítico D-148": el OK del propietario está escrito en D-fase4-1, y el chat de fusión lo lleva en su prompt (D-fase4-20).

### Orden de ejecución (D-fase4-5)

Dos carriles. Dentro de cada carril, **en serie**: el siguiente empieza cuando el anterior está fusionado. Los dos carriles van **a la vez**. Así nunca hay más de dos PR abiertos, ni dos sobre la misma carpeta, los mismos archivos o la base local.

| Carril | Orden | Por qué en este carril |
|---|---|---|
| **A** (base local, `src/app`, textos comunes) | 4.3a → 4.3b → 4.4a → 4.4b → 4.8 → 4.7 → 4.10 → 4.11 | Los cuatro primeros usan la base local; 4.4a, 4.4b, 4.8 y 4.7 tocan `src/app` y `src/core/i18n/locales` |
| **B** (sin base local ni `src/app`) | 4.1 → 4.2 → 4.9 → 4.5a → 4.5b → 4.6 | 4.1, 4.5a y 4.6 cambian `package.json`; 4.5a y 4.5b, `ios/` y `.github/` |

Esperas entre carriles:

- **4.3a** espera a que #110 y #111 (Gemini) estén fusionados o cerrados (D-fase4-6). Si al empezar siguen abiertos, el carril A empieza con el **4.2** (que sale del B) y el B sigue con 4.1 → 4.9 → 4.5a → 4.5b → 4.6.
- **4.8** espera al 4.1 (los dos tocan `src/core/config` y `.env.example`).
- **4.7** espera al 4.6 y al 4.5a (`android/` e `ios/`) y al 4.2 (`public/`).
- **4.10** espera al 4.3b. **4.11** va el último de todos, con los dos carriles terminados.
- 4.12 y 4.13 no se lanzan hasta que el propietario haga sus tareas.

### Lo que dan por hecho todos los bloques

- Se abre con la cabecera de §0 y, debajo, el bloque del PR. Se termina como indica AGENTS.md §8: un archivo `docs/cambios/4.x-<nombre>.md` con sus decisiones `D-4.x-<n>`, sin tocar `CONTEXTO.md`, `docs/ESTADO.md` ni `docs/DECISIONES.md`.
- **Antes de empezar**, `gh pr list` y `git worktree list`: si otro PR abierto toca tus carpetas, para (GUIA-GIT §15).
- **Los criterios se comprueban con tests o con comandos** cuyo resultado se pega en el PR (D-fase4-19). El propietario no prueba PR a PR. Nada de pedirle pruebas.
- **Sin cuentas, pagos ni claves reales (D-fase4-4).** Si algo las necesita, se deja preparado y se dice qué tarea P4-x lo desbloquea.
- **Producción nunca** (regla de oro 12). Las migraciones, solo en local; en staging, solo el 4.10.
- **Los PR de base de datos** siguen AGENTS.md §5 y D-fase4-11: funciones `security definer` con `search_path = ''`, `grant execute` solo a `authenticated`, tests pgTAP de aislamiento y tipos regenerados (`npm run db:types`).
- **Zonas protegidas:** cada bloque dice cuáles toca; esa línea es el permiso expreso de la tarea (regla de oro 9).
- **Librerías:** solo `@sentry/react` (4.1, D-fase4-3) y `@capacitor/ios` (4.5a, D-fase4-14). Ninguna otra.
- Textos en inglés y en español, botones de 44 px o más y los 4 estados de cada pantalla.
- Usuarios inventados del seed, contraseña `password123` (§7).
- **Fusionar:** con el CI en verde, el chat dice "PR N listo para fusionar" y termina. En los PR críticos, el prompt del chat de fusión lleva: "Tienes mi OK (D-fase4-1) para fusionar este PR: borra datos solo en local y staging, nunca en producción."

---

### PR 4.1 — Avisos de errores con Sentry

```
TAREA: que los errores de la app lleguen a Sentry cuando haya DSN.
RAMA: feat/avisos-de-errores
DECISIONES: D-fase4-3 y D-fase4-12. Cierra P-10 (errores).
ZONAS PROTEGIDAS: src/core/lib, src/core/config, src/main.tsx,
package.json y .env.example.
DEPENDENCIA: @sentry/react, versión exacta (OK del propietario en
D-fase4-3). Ninguna otra.

INCLUYE:
1. core/config valida VITE_SENTRY_DSN (opcional, URL) con Zod; vacía =
   Sentry apagado. Anotada en .env.example sin valor.
2. Arranque: si hay DSN, import() dinámico de @sentry/react e init con
   environment = VITE_APP_ENV, sendDefaultPii: false, sin trazas
   (tracesSampleRate 0) y sin grabación de sesiones. Sin DSN, ni se
   carga el paquete.
3. beforeSend: quita los emails de mensajes, excepciones y extras
   (los cambia por "[email]"); no hay usuario ni negocio en el evento.
4. logger.error de core/lib envía el error a Sentry con su contexto
   (que ya va sin datos personales). Lo demás del logger, igual.
5. Los errores de RouteErrorPage y las promesas sin capturar llegan
   por el logger o por la integración por defecto de Sentry.

NO INCLUYE: crear la cuenta de Sentry (P4-1); avisos de caídas (P4-10);
SDK nativo (@sentry/capacitor); cambiar textos de la app.

CRITERIOS DE ACEPTACIÓN (con tests unitarios):
1. Sin VITE_SENTRY_DSN, init no se llama y el build no mete Sentry en
   el paquete principal (pega en el PR el tamaño del chunk principal
   antes y después).
2. Con un DSN de prueba, init se llama con sendDefaultPii false y
   tracesSampleRate 0.
3. beforeSend convierte "fallo de ana@example.com" en "fallo de
   [email]".
4. logger.error("x", { workoutId }) llama a captureException una vez.
5. npm run check en verde.
```

### PR 4.2 — Web en Cloudflare Pages

```
TAREA: dejar la web lista para publicarla en Cloudflare Pages.
RAMA: feat/web-cloudflare
DECISIONES: D-fase4-2 y D-fase4-13. Cierra P-03.
ZONAS PROTEGIDAS: ninguna (public/ y docs/referencia/).

INCLUYE:
1. public/_redirects: "/* /index.html 200", para que recargar
   /coach/clients no dé 404.
2. public/_headers: X-Content-Type-Options nosniff, Referrer-Policy
   strict-origin-when-cross-origin, X-Frame-Options DENY,
   Permissions-Policy (cámara, micrófono y ubicación apagados);
   /assets/* con caché de un año inmutable; index.html sin caché.
3. docs/referencia/guia-cloudflare-pages.md, para el propietario (no
   programador), paso a paso: crear la cuenta, conectar el repositorio
   de GitHub, ajustes de compilación (npm run build, carpeta dist,
   NODE_VERSION 24), variables de entorno de producción y de vistas
   previas (VITE_APP_ENV=staging, VITE_SUPABASE_URL y
   VITE_SUPABASE_PUBLISHABLE_KEY de staging, VITE_PUBLIC_APP_URL y,
   más adelante, VITE_SENTRY_DSN; nunca VITE_ALLOW_WEB_WORKOUTS),
   añadir la dirección *.pages.dev a "Site URL" y "Redirect URLs" de
   Auth en el panel de staging de Supabase, y cómo comprobar que
   funciona.
4. Un test unitario que lee public/_redirects y public/_headers y
   comprueba las reglas de 1 y 2.

NO INCLUYE: crear la cuenta ni publicar (P4-2); dominio (P4-3); CSP
(deuda, D-fase4-13); wrangler ni ninguna dependencia.

CRITERIOS DE ACEPTACIÓN:
1. Tras npm run build existen dist/_redirects y dist/_headers (pega la
   salida de ls dist en el PR).
2. El test del punto 4 pasa.
3. La guía no contiene ningún valor real de clave ni contraseña.
4. npm run check en verde.
```

### PR 4.3a — Base de datos: dejar a un coach y borrar los datos de un cliente dado de baja

```
TAREA: funciones de la base de datos para que el cliente deje a un
coach y para que el coach borre para siempre a un cliente dado de baja.
RAMA: db/dejar-y-borrar-cliente
DECISIONES: D-055, D-fase4-1, D-fase4-7, D-fase4-8 y D-fase4-11.
CRÍTICO D-148 (borrar datos): tienes el OK del propietario en
D-fase4-1, solo en local y staging. Producción nunca.
ZONAS PROTEGIDAS: supabase/ (migración nueva y tests) y
src/core/supabase/database.types.ts (regenerado).
EMPIEZA: con #110 y #111 fusionados o cerrados (D-fase4-6).

INCLUYE:
1. leave_coach(p_tenant_id): el que llama, cliente activo de ese
   negocio, pasa a archived; audit_log 'member.left'. El dueño no
   puede (error 'owner_cannot_leave'). Si no es miembro activo, error.
2. purge_client_data(p_tenant_id, p_user_id): solo el dueño de ese
   negocio y solo si el cliente está archived (si está activo, error
   'client_is_active'). Borra, solo en ese negocio, todo lo de ese
   cliente: entrenos (con ejercicios y series), rutinas asignadas a
   él, días faltados y su regla, peso, medidas, consentimiento de
   salud, set-ups y su fila de tenant_members. audit_log
   'member.purged' con meta {"user_id": …} y nada más.
3. La lógica de "borrar todo lo de un usuario en un negocio" en una
   función privada (private.purge_member_data) que reutilizará el
   4.3b. Debe cubrir también las columnas o tablas que trajeron #110
   y #111.
4. Tests pgTAP (archivo nuevo en supabase/tests/) con los casos de los
   criterios.

NO INCLUYE: pantallas (4.4a); borrar la cuenta (4.3b); tocar
políticas que ya existen.

CRITERIOS DE ACEPTACIÓN (pgTAP, npm run db:test en verde):
1. Ana deja Iron Lab: queda archived, hay 'member.left' y la plaza se
   libera.
2. coach.iron no puede llamar a leave_coach en su propio negocio.
3. coach.iron no puede purgar a Ana mientras está activa.
4. coach.norte purga a Fran (dado de baja): no queda ninguna fila de
   Fran con el tenant de Norte en ninguna tabla de negocio; sus filas
   de otros negocios (si las hay) siguen.
5. coach.iron no puede purgar a Fran (otro negocio), ni Ana a nadie.
6. Tras la purga, Fran puede volver a unirse a Norte con su código.
7. Ninguna función nueva se puede llamar sin sesión (anon).
```

### PR 4.3b — Base de datos: borrar la cuenta y descargar los propios datos

```
TAREA: funciones de la base de datos para borrar la propia cuenta y
para descargar los propios datos.
RAMA: db/borrar-cuenta-y-exportar
DECISIONES: D-fase4-1, D-fase4-9, D-fase4-10 y D-fase4-11.
CRÍTICO D-148 (borrar datos): tienes el OK del propietario en
D-fase4-1, solo en local y staging. Producción nunca.
ZONAS PROTEGIDAS: supabase/ y database.types.ts (regenerado).
EMPIEZA: con el 4.3a fusionado.

INCLUYE:
1. delete_my_account(): si el que llama es dueño de un negocio con
   algún cliente activo, error 'owner_has_active_clients'. Si no:
   borra su negocio entero (si tiene); en cada negocio donde es
   cliente, private.purge_member_data y audit_log
   'member.account_deleted' sin datos personales; borra su perfil y,
   al final, su fila de auth.users. Comprueba que las claves foráneas
   no lo bloquean (on delete) y lo ajusta si hace falta, sin cambiar
   lo que ven los demás.
2. export_my_data(): devuelve un jsonb con schema_version,
   generated_at, perfil, espacios (nombre del negocio y rol),
   consentimientos, entrenos con ejercicios y series, peso, medidas,
   set-ups, días faltados y rutinas asignadas. Solo filas del que
   llama.
3. Tests pgTAP.

NO INCLUYE: pantallas (4.4b); borrar el logo de Storage (lo hace la
app, D-fase4-9).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. coach.iron (con clientes activos) recibe 'owner_has_active_clients'
   y no se borra nada.
2. Ana borra su cuenta: no queda ninguna fila con su user_id en
   ninguna tabla de public ni en auth.users; los datos de Bruno siguen.
3. Un coach sin clientes activos (el test lo prepara) borra su cuenta:
   desaparece su negocio con todas sus filas; los otros negocios no
   cambian.
4. export_my_data de Ana trae sus entrenos y su peso, y ninguna fila
   de Bruno ni de otro negocio (el test lo busca por user_id).
5. Ninguna de las dos se puede llamar sin sesión.
```

### PR 4.4a — Pantallas: dejar a un coach y borrar datos para siempre

```
TAREA: que el cliente pueda dejar a un coach y el coach borrar a un
cliente dado de baja.
RAMA: feat/dejar-y-borrar-cliente
DECISIONES: D-055, D-fase4-1, D-fase4-7 y D-fase4-8.
CRÍTICO D-148 (borrar datos): OK en D-fase4-1, solo local y staging.
ZONAS PROTEGIDAS: src/core/tenancy (api de leave_coach) y
src/core/i18n/locales.
EMPIEZA: con el 4.3b fusionado.

INCLUYE:
1. "Mis espacios" (cliente): "Dejar a este coach" en cada espacio de
   cliente, con una confirmación que dice lo que pasa ("Perderás el
   acceso a [coach]. Para volver, tendrá que reactivarte"). Si hay
   entrenos sin subir, avisa antes (como cerrar sesión, D-118). Al
   terminar, se aplica D-056 (otro espacio, o /welcome).
2. clients, pestaña "Dados de baja": "Borrar datos para siempre", con
   un diálogo que lista lo que se borra y pide escribir BORRAR (DELETE
   en inglés). Solo para el dueño.
3. El mensaje de unirse con el código de un coach del que estás de
   baja pasa a ser neutro (D-fase4-7).
4. Un e2e nuevo con los dos flujos.

NO INCLUYE: borrar la cuenta ni descargar datos (4.4b).

CRITERIOS DE ACEPTACIÓN (e2e, npm run test:e2e en verde):
1. Como Ana: "Dejar a este coach" → confirmo → llego a /welcome; como
   coach.iron, Ana sale en "Dados de baja".
2. Como coach.norte: en Fran, "Borrar datos para siempre" sin escribir
   BORRAR, el botón sigue desactivado; con BORRAR, Fran desaparece de
   la lista.
3. Ana intenta volver con IRONLAB1: sale el mensaje neutro.
4. Tests unitarios del diálogo (botón desactivado hasta la palabra).
```

### PR 4.4b — Pantallas: borrar mi cuenta y descargar mis datos

```
TAREA: "Borrar mi cuenta" y "Descargar mis datos" en Cuenta.
RAMA: feat/borrar-cuenta-y-exportar
DECISIONES: D-fase4-1, D-fase4-9 y D-fase4-10.
CRÍTICO D-148 (borrar datos): OK en D-fase4-1, solo local y staging.
ZONAS PROTEGIDAS: src/core/auth (api y hooks) y
src/core/i18n/locales.
EMPIEZA: con el 4.4a fusionado.

INCLUYE:
1. En la sección Cuenta (cliente y coach): "Descargar mis datos"
   llama a export_my_data y descarga el JSON (web) o lo comparte
   (app, core/native como el Excel). Nombre de D-fase4-10.
2. "Borrar mi cuenta": un diálogo que explica qué se borra, pide la
   contraseña y vuelve a entrar con ella antes de llamar a
   delete_my_account. Si es dueño con clientes activos, el mensaje
   'owner_has_active_clients' traducido, con enlace a Clientes. Si es
   dueño, antes borra el logo con lo que ya existe (remove_logo y
   Storage); si falla, logger.error y sigue.
3. Después: cierra sesión, vacía la cola de subida, la caché de
   consultas guardada y el último espacio, y lleva a /start con "Tu
   cuenta se ha borrado".
4. Un e2e nuevo.

NO INCLUYE: la página pública de borrado (4.8).

CRITERIOS DE ACEPTACIÓN (e2e):
1. Como Ana: "Descargar mis datos" descarga un JSON que tiene sus
   entrenos y no tiene "bruno".
2. Como Ana: contraseña equivocada → "La contraseña no es correcta" y
   no se borra nada.
3. Como Ana: contraseña buena → llego a /start; volver a entrar con
   ana@example.com falla.
4. Como coach.iron: "Borrar mi cuenta" → mensaje de clientes activos.
5. Tests unitarios: tras borrar se vacían los tres almacenes del
   punto 3.
```

### PR 4.5a — Proyecto de iOS y su compilación en la nube

```
TAREA: el proyecto nativo de iOS y comprobar en GitHub que compila.
RAMA: feat/app-ios
DECISIONES: D-116, D-117 y D-fase4-14.
ZONAS PROTEGIDAS: capacitor.config.ts, package.json, .github/
(workflow nuevo) y src/core/native si hace falta.
DEPENDENCIA: @capacitor/ios, de la misma versión mayor que
@capacitor/android (D-fase4-14). Ninguna otra.
EMPIEZA: con el 4.1 fusionado (package.json).

INCLUYE:
1. ios/ generado con npx cap add ios (gestor de paquetes Swift, el de
   Capacitor 8) y guardado en Git, con el identificador provisional
   app.athletecore.mobile, nombre "ATHLETE CORE", solo vertical,
   ITSAppUsesNonExemptEncryption = false y un PrivacyInfo.xcprivacy
   (sin rastreo; datos: email, nombre, salud y actividad física,
   ligados a la cuenta, solo para la función de la app).
   Si la CLI no deja generarlo en Windows, se genera en el job de
   macOS del punto 2 con un paso manual, y el PR lo explica.
2. .github/workflows/ios.yml: macOS, npm ci, npm run build,
   npx cap sync ios y xcodebuild para el simulador sin firmar
   (CODE_SIGNING_ALLOWED=NO). Se lanza a mano y en los PR que cambian
   ios/**, capacitor.config.ts o package.json.
3. Las zonas seguras, la barra de estado y el teclado se ven bien en
   iPhone (los estilos de Android ya usan env(safe-area-inset-*);
   comprobar que bastan).
4. docs/referencia/guia-ios.md: qué hace cada pieza y que hace falta
   la tarea P4-6 para instalarla en un iPhone.

NO INCLUYE: firmar ni subir a TestFlight (4.5b); enlaces (4.7);
icono definitivo (P4-9).

CRITERIOS DE ACEPTACIÓN:
1. npx cap sync ios sin errores (pega la salida).
2. El workflow ios.yml del PR, en verde.
3. Tests unitarios de core/native para la plataforma 'ios'
   (isNativeApp y canLogWorkouts como en Android).
4. npm run check en verde.
```

### PR 4.5b — Subir a TestFlight desde GitHub

```
TAREA: un botón en GitHub Actions que compila, firma y sube la app de
iOS a TestFlight, listo para cuando existan las cuentas.
RAMA: feat/ios-testflight
DECISIONES: D-fase4-4 y D-fase4-14.
ZONAS PROTEGIDAS: .github/ (workflow nuevo).
EMPIEZA: con el 4.5a fusionado.

INCLUYE:
1. .github/workflows/ios-testflight.yml, solo workflow_dispatch.
   Primer paso: comprueba que existen los secretos
   APP_STORE_CONNECT_KEY_ID, APP_STORE_CONNECT_ISSUER_ID,
   APP_STORE_CONNECT_PRIVATE_KEY y APPLE_TEAM_ID, y las variables
   públicas VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY; si
   falta alguno, para con un mensaje que dice cuál y la tarea P4-6.
2. Compila la web, cap sync ios, xcodebuild archive con firma
   automática (-allowProvisioningUpdates y la clave de API), exporta
   con un ExportOptions.plist (app-store-connect, destino upload) y
   lo sube. Número de compilación = github.run_number.
3. La clave privada se escribe en un archivo temporal del runner y se
   borra al terminar, también si falla.
4. docs/referencia/guia-ios.md: sección "Subir a TestFlight", con los
   pasos de P4-6 y cómo lanzar el workflow.

NO INCLUYE: crear cuentas, certificados ni secretos (P4-6).

CRITERIOS DE ACEPTACIÓN:
1. El CI del PR en verde (el workflow nuevo no se ejecuta en los PR).
2. En el PR se pega el fragmento que valida los secretos, y la guía
   lista cada secreto con dónde se consigue.
3. Ningún secreto ni Team ID real aparece en el diff.
```

### PR 4.6 — Android para Google Play

```
TAREA: generar el paquete de Android que se sube a Google Play.
RAMA: feat/android-play
DECISIONES: D-fase4-4 y D-fase4-15.
ZONAS PROTEGIDAS: package.json, .gitignore y android/.
EMPIEZA: con el 4.5b fusionado (carril B).

INCLUYE:
1. android/app/build.gradle: firma de publicación leída de
   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS
   y ANDROID_KEY_PASSWORD; versionName de package.json y versionCode
   con la fórmula de D-fase4-15. targetSdk, el que exige Google Play
   hoy (compruébalo y anótalo).
2. npm run android:bundle (script en scripts/): build de la web, cap
   sync android y gradlew bundleRelease. Sin las 4 variables, para y
   dice cuáles faltan. La función de versionCode, pura y con test.
3. .gitignore: *.jks, *.keystore y keystore.properties.
4. docs/referencia/guia-google-play.md: crear la clave de firma
   (keytool) y guardarla fuera del repositorio y en el gestor de
   contraseñas, generar el AAB, subirlo a prueba interna y a prueba
   cerrada (cuentas personales: 12 probadores durante 14 días antes de
   producción), la firma de apps de Google Play y la huella SHA-256
   que pedirá el 4.13.

NO INCLUYE: crear la cuenta de Google Play (P4-5); icono definitivo
ni cambiar el identificador de la app (P4-9).

CRITERIOS DE ACEPTACIÓN:
1. Test unitario: 1.2.3 → 10203; 0.1.0 → 100.
2. npm run android:bundle sin variables para con el mensaje (pega la
   salida).
3. Con una clave de prueba creada en la carpeta temporal (nunca en el
   repositorio), genera app-release.aab firmado (pega la salida de
   jarsigner -verify). Si el equipo no tiene el SDK de Android, dilo
   en el PR.
4. npm run check en verde.
```

### PR 4.7 — Enlaces que abren la app

```
TAREA: que athletecore://join?code=XXXX abra la app instalada en la
pantalla de unirse.
RAMA: feat/enlaces-a-la-app
DECISIONES: D-051 y D-fase4-16.
ZONAS PROTEGIDAS: src/core/native, src/core/i18n/locales, android/ e
ios/.
EMPIEZA: con 4.8, 4.6, 4.5a y 4.2 fusionados.

INCLUYE:
1. android/ (intent-filter) e ios/ (CFBundleURLTypes): esquema
   athletecore.
2. core/native: escucha appUrlOpen (@capacitor/app, ya instalado),
   valida el enlace con Zod contra una lista de rutas permitidas
   (hoy, solo /join con code) y navega a /join?code=XXXX. También
   acepta https://<host de VITE_PUBLIC_APP_URL>/join, para cuando
   llegue el 4.13. Lo demás se ignora con logger.warn, sin la URL
   entera.
3. /join en el navegador de un móvil: enlace secundario "¿Tienes la
   app? Ábrela" con el esquema. No sale en el ordenador ni dentro de
   la app.
4. docs/referencia/enlaces-de-la-app/: plantillas de assetlinks.json
   y apple-app-site-association con los huecos marcados, y qué tarea
   del propietario rellena cada hueco (para el 4.13). No van en
   public/.

NO INCLUYE: enlaces https verificados ni enlace por email (4.13).

CRITERIOS DE ACEPTACIÓN (tests unitarios):
1. "athletecore://join?code=IRONLAB1" → navega a /join?code=IRONLAB1.
2. "athletecore://coach/clients", "javascript:…" y un code con
   caracteres raros → se ignoran.
3. El enlace "Ábrela" sale con un user agent de Android y no con uno
   de escritorio.
4. npx cap sync sin errores; npm run check en verde.
```

### PR 4.8 — Textos legales v2 y página "Borrar tu cuenta"

```
TAREA: segundo borrador de los textos legales para el abogado y la
página pública de borrado que pide Google Play.
RAMA: feat/legal-v2
DECISIONES: D-060, D-126, D-fase4-9, D-fase4-10 y D-fase4-18.
ZONAS PROTEGIDAS: src/core/i18n/locales, src/core/config y
.env.example.
EMPIEZA: con el 4.4b y el 4.1 fusionados.

INCLUYE:
1. /legal/privacy, /legal/terms y /legal/coach-terms, versión 2 en
   en y es, marcados "Borrador pendiente de revisión legal": quién es
   responsable y quién encargado (D-060), proveedores (Supabase UE,
   Resend, Cloudflare, Sentry UE, Google y Apple), qué se guarda y
   cuánto tiempo, datos de salud (D-126), menores (propuesta de D-126,
   marcada como pendiente), y cómo descargar, dejar a un coach y
   borrar la cuenta dentro de la app. coach-terms con el anexo de
   encargado del tratamiento.
2. Página pública /legal/delete-account: pasos para borrar la cuenta
   en la app, qué se borra y qué no, y un email de contacto de
   VITE_SUPPORT_EMAIL (opcional, validada en core/config, anotada en
   .env.example); sin ella, se omite esa línea. Enlazada desde la
   política de privacidad.
3. No cambia la versión de términos que se guarda al aceptar.
4. docs/referencia/legal-para-el-abogado.md: lista de preguntas
   (edad de los menores por país, base legal de los datos de salud,
   transferencias fuera de la UE, conservación, reembolsos en la Fase
   5) y qué partes del texto son propuesta.

NO INCLUYE: página de reembolsos (Fase 5, D-fase4-18); aviso de
cookies (no hay seguimiento, D-060).

CRITERIOS DE ACEPTACIÓN:
1. Test de locales: en y es tienen las mismas claves.
2. Test: /legal/delete-account se abre sin sesión; sin
   VITE_SUPPORT_EMAIL no sale la línea del email.
3. e2e: desde /legal/privacy se llega a /legal/delete-account.
4. El test de registro sigue guardando la misma versión de términos.
```

### PR 4.9 — Fichas de tienda, formularios de privacidad y guía de pilotos

```
TAREA: dejar escrito todo lo que piden las tiendas y la guía para los
coaches piloto. Solo documentación.
RAMA: docs/tiendas-y-pilotos
DECISIONES: D-070, D-126 y D-fase4-4.

INCLUYE:
1. docs/referencia/fichas-de-tienda.md: nombre, subtítulo, descripción
   corta y larga en en y es, palabras clave, categoría, clasificación
   por edades (respuestas del cuestionario), lista de capturas que
   hay que hacer y notas para la revisión de Apple (cuenta de prueba
   de staging del seed).
2. docs/referencia/privacidad-en-las-tiendas.md: respuestas para
   "Seguridad de los datos" de Google Play y "Privacidad de la app"
   de Apple, sacadas de lo que guarda la app de verdad (tablas de
   supabase/migrations y Sentry), con el porqué de cada respuesta.
3. docs/referencia/guia-pilotos.md: cómo dar de alta a 3–5 coaches,
   qué probar con ellos la primera semana, las preguntas de D-070 y
   cómo recoger lo que digan.

NO INCLUYE: código; publicar nada.

CRITERIOS DE ACEPTACIÓN:
1. Cada respuesta de privacidad cita la tabla o el servicio del que
   sale.
2. npm run format:check en verde.
```

### PR 4.10 — Staging: migraciones de la Fase 4

```
TAREA: aplicar en staging las migraciones del 4.3a y del 4.3b y pasar
los tests contra staging, como en #109.
RAMA: docs/staging-fase-4
DECISIONES: D-fase4-1 y docs/cambios/staging-migracion-22.md.
CRÍTICO D-148: OK en D-fase4-1 para staging. Producción nunca:
comprueba antes con supabase projects list que el ref enlazado es el
de athlete-core-staging (udlqahiitcjsnldypqal). Si es otro, para.
EMPIEZA: con el 4.3b fusionado.

INCLUYE:
1. supabase db push --remote --dry-run: solo deben salir las
   migraciones de la Fase 4 (y las de #110 y #111 si faltaran; dilo).
2. supabase db push --remote --yes y supabase test db contra staging.
3. docs/cambios/staging-fase-4.md con lo aplicado y el resultado.

Si la CLI no tiene sesión o pide la contraseña de la base de datos y
no la tienes, para: queda como tarea del propietario (P4-4) y el PR
solo deja escritos los comandos.

CRITERIOS DE ACEPTACIÓN:
1. Pegados en el archivo de cambios: el dry-run, el push y "Result:
   PASS" de los tests.
```

### PR 4.11 — Resumen de la Fase 4

```
TAREA: resumir docs/cambios de la Fase 4 en CONTEXTO.md y
docs/ESTADO.md (D-153) y marcar lo hecho en PROMPTS §8.
RAMA: docs/resumen-fase-4
EMPIEZA: con los PR 4.1 a 4.10 fusionados.

INCLUYE: la Fase 4 en ESTADO con lo hecho y lo que espera al
propietario (lista P4-x); CONTEXTO con "Siguiente tarea" = las
tareas P4-x y la prueba completa (P4-13); P-03 y P-10 cerradas por
D-fase4-2 y D-fase4-3.

CRITERIOS DE ACEPTACIÓN: CONTEXTO.md por debajo de 80 líneas;
npm run format:check en verde.
```

### PR 4.12 y 4.13 — Bloqueados (no se lanzan hoy)

- **4.12 — Entrar con Google y con Apple (D-047, D-fase4-17).** Espera a P4-6 y P4-8. Botones en `/start` y `/login`; en la app del móvil, el inicio de sesión de cada sistema; una cuenta nueva por Google o Apple pasa por la casilla de términos y edad (D-060) y por el nombre (D-040) antes de entrar. Su prompt se escribe cuando existan las cuentas.
- **4.13 — Enlaces `https` a la app y entrar con enlace por email (D-039, D-051, D-fase4-16).** Espera a P4-3, P4-5 y P4-6. Rellena las plantillas del 4.7 en `public/.well-known/`, añade App Links y Universal Links, y el enlace en el email de entrar.

---

### Tareas del propietario

Pasos manuales que los agentes no pueden hacer (D-fase4-4). Cada una dice qué desbloquea. Las guías citadas las escriben los PR de esta fase.

| Tarea | Pasos exactos | Desbloquea |
|---|---|---|
| **P4-1 · Sentry** | 1. Crear una cuenta en sentry.io eligiendo la región de datos **UE**. 2. Crear un proyecto "React" llamado `athlete-core`. 3. Copiar el **DSN** (Settings → Client Keys). 4. Ponerlo como `VITE_SENTRY_DSN` en Cloudflare Pages (producción y vistas previas) y en tu `.env.staging.local`. 5. En Settings → Security & Privacy, activar "Data Scrubber" y "Use Default Scrubbers". | Avisos reales de errores (4.1) |
| **P4-2 · Cloudflare Pages** | Seguir `docs/referencia/guia-cloudflare-pages.md`: cuenta gratuita, conectar el repositorio, ajustes de compilación, variables de entorno, y añadir la dirección `*.pages.dev` a Auth en el panel de staging de Supabase. Después, poner esa dirección como `VITE_PUBLIC_APP_URL`. | Web publicada y vista previa por PR (4.2, cierra P-03); enlaces de invitación correctos en la app instalada |
| **P4-3 · Dominio** | Comprar el dominio (en Cloudflare, para tenerlo todo junto); en Pages → Custom domains, añadirlo; cambiar `VITE_PUBLIC_APP_URL`, la Site URL de Supabase y el dominio de envío de Resend. | 4.13 (enlaces https y enlace por email) |
| **P4-4 · Supabase de staging y de producción** | Si el 4.10 no pudo: `supabase link --project-ref udlqahiitcjsnldypqal`, `supabase db push --remote` y `supabase test db` (guía en `supabase/README.md`). Antes del primer usuario real: crear o revisar el proyecto de producción en la UE, aplicar tú mismo sus migraciones y decidir el plan de pago con copias de seguridad (D-063). | Funciones de la Fase 4 en staging; pilotos con datos reales |
| **P4-5 · Google Play** | 1. Cuenta de desarrollador (25 USD, verificación de identidad). 2. Crear la app y aceptar "Firma de apps de Google Play". 3. Crear tu clave de firma con `docs/referencia/guia-google-play.md` y guardarla en tu gestor de contraseñas. 4. `npm run android:bundle` y subir el AAB a prueba interna. 5. Si la cuenta es personal: prueba cerrada con 12 probadores durante 14 días antes de pedir producción. 6. Rellenar "Seguridad de los datos" con `privacidad-en-las-tiendas.md` y la ficha con `fichas-de-tienda.md`, y poner como enlace de borrado `<web>/legal/delete-account`. 7. Copiar la huella SHA-256 de la firma de apps. | Google Play; 4.13 (huella) |
| **P4-6 · Apple** | 1. Apple Developer Program (99 USD al año). 2. En App Store Connect, crear la app con el identificador definitivo (P4-9). 3. Users and Access → Integrations: crear una clave de API con rol App Manager y descargar el `.p8` (solo se puede una vez). 4. En GitHub → Settings → Secrets and variables → Actions, crear los secretos `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_PRIVATE_KEY` (contenido del `.p8`) y `APPLE_TEAM_ID`, y las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` de staging. 5. Actions → "iOS TestFlight" → Run workflow. 6. En TestFlight, añadir probadores. | TestFlight (4.5b); 4.12 (Apple); 4.13 (Team ID) |
| **P4-7 · Abogado** | Darle los textos de `/legal/*` (4.8) y `docs/referencia/legal-para-el-abogado.md`. Con sus cambios, un agente los pasa a la app y sube la versión de términos. | Primer usuario real (D-060, D-126) |
| **P4-8 · Google Cloud y Apple para entrar** | Google Cloud: proyecto, pantalla de consentimiento OAuth y clientes OAuth (web, Android con la huella de P4-5, e iOS). Apple: Services ID y clave de "Sign in with Apple". Los secretos van en el panel de Supabase (Auth → Providers), nunca en el repositorio. | 4.12 |
| **P4-9 · Nombre, icono e identificador** | Decidir el nombre en las tiendas, el icono definitivo (PNG de 1024 × 1024) y el identificador de la app (`app.athletecore.mobile` u otro). El identificador **no se puede cambiar** después de la primera subida a Google Play. | P4-5 y P4-6; un PR pequeño cambia el icono y el identificador |
| **P4-10 · Avisos de caídas** | Crear un monitor gratuito (UptimeRobot o Better Stack) que compruebe la web cada 5 minutos y avise por email; suscribirse a status.supabase.com. | Cierra P-10 (caídas) |
| **P4-11 · Resend** | Revisar si 100 emails al día bastan para los pilotos (D-046); si no, el plan de pago es decisión tuya. | Pilotos |
| **P4-12 · Pilotos** | Elegir 3–5 coaches y seguir `docs/referencia/guia-pilotos.md`. Solo después de P4-7 si van a entrar datos reales. | Fase 4 terminada |
| **P4-13 · Prueba completa** | Al cerrar la fase, probar como coach y como cliente en Android y en la web: dejar a un coach, borrar datos, descargar datos, borrar la cuenta y abrir `athletecore://join?code=IRONLAB1`. Lista de cambios para un lote de arreglos. | Cierre de la fase |

---

## 9. Fase 5 — Planes y pagos

> **Estado a 2026-12-07:** todo lo de esta fase que podía hacer un agente está **hecho** (5.1 a 5.16, ver las marcas de la tabla) salvo el **5.17**, que es el PR 159, abierto y esperando el OK escrito del propietario. Las decisiones P5-D1 a P5-D10 las tomó Claude por delegación (`docs/cambios/revision-delegadas-fases-5-y-6.md`). Lo que sigue sin hacer es del propietario: `docs/PANEL-PROPIETARIO.md`.

El diseño y sus decisiones están en `docs/cambios/fase-5-diseno.md` (D-fase5-1 a D-fase5-17). Son **13 PR listos para lanzar** (el 5.1, el 5.5 y el 5.12 esperan además un OK escrito del propietario), todos de **Claude**, y **4 bloqueados por decisiones o cuentas del propietario** (lista P5-x al final). La fase deja listos los planes, los límites, el estado del negocio y las pruebas gratuitas del coach; el proveedor de pagos se enchufa cuando exista la cuenta. Nada de esta fase toca producción ni cobra dinero de verdad.

| Lote | PR | Qué hace | Rama | Quién | Base local | Carpetas que toca | Crítico D-148 |
|---|---|---|---|---|---|---|---|
| 1. Planes | 5.1 | BD: precios en céntimos y suscripción del negocio | `db/planes-y-suscripcion` | Claude | Sí | `supabase/` · hecho (#137) | No |
| | 5.2 | BD: estado del negocio (pago pendiente, suspendido, cancelado) | `db/estado-del-negocio` | Claude | Sí | `supabase/` · hecho (#139) | No · revisión de seguridad (toca `is_member`) |
| | 5.3 | Dinero y plazas en `core/billing` (solo lógica) | `feat/billing-modelo` | Claude | No | `src/core/billing` · hecho (#138) | No |
| 2. Pruebas | 5.4 | BD: códigos de prueba y clientes en prueba | `db/pruebas-gratuitas` | Claude | Sí | `supabase/` · hecho (#142) | No |
| | 5.5 | BD: borrado automático de las pruebas que no contratan | `db/borrado-de-pruebas` | Claude | Sí | `supabase/` · hecho (#149, deuda #157) | **Sí** · OK por delegación (D-5.5-1), nace apagado |
| | 5.6 | Resumen de la prueba y proyecciones (solo lógica) | `feat/resumen-de-prueba` | Claude | No | `progress` (`model/`) · hecho (#140) | No |
| | 5.7 | Pantallas del coach: códigos de prueba, "En prueba" y "Cómo contactarme" | `feat/pruebas-coach` | Claude | Sí (e2e) | `clients`, `src/app/coach`, `src/core/tenancy`, `src/core/i18n/locales`, `e2e/` · hecho (#144) | No |
| | 5.8 | Pantallas del cliente en prueba y pantalla de cierre | `feat/pruebas-cliente` | Claude | Sí (e2e) | `src/app/client`, `progress` (pantalla), `src/core/i18n/locales`, `e2e/` · hecho (#145) | No |
| 3. Facturación | 5.9 | Pantalla "Plan y facturación" y avisos del estado del negocio | `feat/plan-y-facturacion` | Claude | Sí (e2e) | `src/core/billing`, `src/app`, `src/core/i18n/locales`, `e2e/` · hecho (#146) | No |
| | 5.10 | Borradores legales v3: suscripción, reembolsos, pruebas e IA | `docs/legal-v3` | Claude | No | `docs/referencia/` · hecho (#141) | No |
| | 5.11 | Guía del proveedor de pagos | `docs/guia-pagos` | Claude | No | `docs/referencia/` · hecho (#143) | No |
| 4. Cierre | 5.12 | Staging: migraciones de la Fase 5 | `docs/staging-fase-5` | Claude | No (staging) | Solo `docs/cambios/` · hecho (#153) | **Sí** · OK por delegación; no se aplicó nada |
| | 5.13 | Resumen de la Fase 5 | `docs/resumen-fase-5` | Claude | No | `CONTEXTO.md`, `docs/ESTADO.md`, marcas de §9 · hecho (#147) | No |
| Bloqueados | 5.14 | Precios reales | `db/precios-reales` | Claude | Sí | `supabase/` · hecho (#152, fixtures #160) | No · decidido por delegación (P5-D1 a P5-D4) |
| | 5.15 | Cobro con el proveedor: alta, cambio de plan y avisos (webhook) | `feat/cobro-proveedor` | Claude | Sí | `supabase/functions/`, `supabase/`, `src/core/billing`, `src/app/coach` · hecho (#155, endurecimiento #162) | No · sin cuentas ni claves (D-fase5-1) |
| | 5.16 | Portal de facturación y facturas | `feat/portal-facturacion` | Claude | No | `supabase/functions/`, `src/core/billing` · hecho (#158) | No |
| | 5.17 | Datos de un negocio cancelado | `db/negocio-cancelado` | Claude | Sí | `supabase/` | **Sí** · PR 159 abierto, espera el OK escrito del propietario |

"Base local": si el PR necesita `db:reset`, `db:test` o los tests e2e. Los nombres sin ruta son módulos de `src/modules/`. "Crítico D-148": el OK del propietario tiene que estar escrito (P5-D9) antes de lanzarlo, y el chat de fusión lo lleva en su prompt (D-fase5-16).

### Orden de ejecución (D-fase5-2)

Dos carriles, como en la Fase 4. Dentro de cada carril, **en serie**: el siguiente empieza cuando el anterior está fusionado. Los dos carriles van **a la vez**.

| Carril | Orden | Por qué en este carril |
|---|---|---|
| **A** (base local, `src/app`, textos comunes) | 5.1 → 5.2 → 5.4 → 5.5 → 5.7 → 5.8 → 5.9 → 5.12 → 5.13 | Los cuatro primeros cambian `supabase/`; 5.7, 5.8 y 5.9 tocan `src/app`, `src/core/i18n/locales` y los e2e |
| **B** (sin base local ni `src/app`) | 5.3 → 5.6 → 5.10 → 5.11 | Lógica pura y documentación; ninguno comparte carpeta con el carril A mientras corren |

Esperas:

- **El carril A empieza cuando la Fase 4 haya cerrado su carril A** (4.10 fusionado): usa la base local, `src/app` y los textos comunes. **El carril B puede empezar ya**: no comparte carpetas con ningún PR abierto de la Fase 4.
- **5.5** solo se lanza con el OK escrito de P5-D9. Sin él, el carril A salta al 5.7 y el 5.5 va justo antes del 5.12.
- **5.8** espera al 5.6 (usa su lógica). **5.9** espera al 5.3 (`src/core/billing`).
- **5.12** espera a todos los PR de base de datos del carril A. **5.13** va el último, con los dos carriles terminados.
- 5.14 a 5.17 no se lanzan hasta que el propietario haga lo que dice su línea.

### Lo que dan por hecho todos los bloques

- Se abre con la cabecera de §0 y, debajo, el bloque del PR. Se termina como indica AGENTS.md §8: un archivo `docs/cambios/5.x-<nombre>.md` con sus decisiones `D-5.x-<n>`, sin tocar `CONTEXTO.md`, `docs/ESTADO.md` ni `docs/DECISIONES.md`.
- **Antes de empezar**, `gh pr list` y `git worktree list`: si otro PR abierto toca tus carpetas, para (GUIA-GIT §15).
- **Los criterios se comprueban con tests o con comandos** cuyo resultado se pega en el PR (D-fase4-19). El propietario no prueba PR a PR.
- **Sin cuentas, pagos ni claves reales (D-fase5-1).** Nada de crear cuentas en un proveedor de pagos, ni claves de prueba de verdad: lo que las necesite queda en los PR bloqueados.
- **Dinero:** siempre en **céntimos** (`integer`) más el código de moneda ISO 4217 en mayúsculas (`EUR`). Nunca `numeric` ni decimales para importes. Se muestra con `Intl.NumberFormat` según el idioma (D-fase5-4).
- **Producción nunca** (regla de oro 12). Las migraciones, solo en local; en staging, solo el 5.12.
- **Los PR de base de datos** siguen AGENTS.md §5 y D-fase4-11: funciones `security definer` con `search_path = ''`, `grant execute` solo a `authenticated` (o a nadie si son privadas), tests pgTAP de aislamiento y tipos regenerados (`npm run db:types`).
- **Zonas protegidas:** cada bloque dice cuáles toca; esa línea es el permiso expreso de la tarea (regla de oro 9).
- **Librerías:** ninguna nueva en los PR que se lanzan ya. La extensión `pg_cron` (5.5) espera el OK de P5-D10, y la tabla `plan_prices` como excepción de ARQUITECTURA §8 (5.1), el de P5-D11.
- **La app del móvil no enseña precios ni enlaces de pago** (D-fase5-5). En la app instalada, el plan solo se consulta.
- Textos en inglés y en español, botones de 44 px o más y los 4 estados de cada pantalla.
- Usuarios inventados del seed, contraseña `password123` (§7). Los precios del seed son **inventados** y lo dicen en un comentario.
- **Fusionar:** con el CI en verde, el chat dice "PR N listo para fusionar" y termina. En los PR críticos, el prompt del chat de fusión lleva la línea de D-fase5-16.

---

### PR 5.1 — Base de datos: precios en céntimos y suscripción del negocio

```
TAREA: guardar los precios de cada plan en céntimos y la suscripción
de cada negocio, sin proveedor de pagos todavía.
RAMA: db/planes-y-suscripcion
DECISIONES: D-017, D-ideas-13, D-ideas-15, D-fase5-3, D-fase5-4 y
D-fase5-7.
ZONAS PROTEGIDAS: supabase/ (migración nueva, seed y tests),
database.types.ts (regenerado) y docs/ARQUITECTURA.md §8 (una línea:
plan_prices es otra tabla de plataforma sin tenant_id, como plans),
SOLO con el OK de P5-D11 en el prompt. Sin él, para.
EMPIEZA: con el 4.10 fusionado (carril A de la Fase 4 cerrado).

INCLUYE:
1. plan_prices (catálogo de plataforma, sin tenant_id, como plans):
   id uuid, plan → plans(key), billing_interval ('month' | 'year'),
   currency (char(3), '^[A-Z]{3}$'), amount_cents integer > 0,
   tax_behavior ('exclusive' | 'inclusive'), provider_price_id text
   null, is_active boolean. Única (plan, billing_interval, currency)
   entre las activas. select para anon y authenticated (la página de
   precios es pública); nadie escribe desde la app.
2. tenant_subscriptions (tabla de negocio, plantilla de AGENTS §5):
   tenant_id (única: una por negocio), plan, billing_interval,
   currency, status ('none' | 'active' | 'past_due' | 'canceled'),
   current_period_end, cancel_at_period_end, provider,
   provider_customer_id, provider_subscription_id, updated_at.
   RLS: solo el dueño la lee; nadie la escribe desde la app.
3. private.billing_events (esquema private, no expuesto): id del
   evento del proveedor (clave primaria, para no aplicar dos veces el
   mismo aviso), tipo, tenant_id, recibido, payload jsonb.
4. private.apply_subscription_change(...): la única forma de cambiar
   plan y suscripción. Idempotente por id de evento. Actualiza
   tenant_subscriptions y tenants.plan, y deja audit_log
   'billing.plan_changed' con plan anterior y nuevo (sin importes ni
   datos de tarjeta). Sin grant a authenticated: la llamará la función
   del proveedor (5.15) y, mientras tanto, el propietario a mano.
5. get_billing_overview(p_tenant_id): solo el dueño. Devuelve plan,
   estado, plazas usadas y máximas (clientes activos, sin contar los
   que están en prueba cuando exista el 5.4), fin del periodo y los
   precios activos de los planes de coach.
6. seed: precios inventados en EUR (mensual y anual) para los planes
   actuales, con un comentario "precios inventados, no son los
   reales (P5-D2)".

NO INCLUYE: cambiar los planes ni sus límites (5.14); el estado del
negocio (5.2); proveedor de pagos (5.15); pantallas (5.9).

CRITERIOS DE ACEPTACIÓN (pgTAP, npm run db:test en verde):
1. Un precio con amount_cents 0, negativo, decimal o moneda 'eur'
   falla.
2. anon y Ana leen plan_prices; nadie puede insertar ni cambiar.
3. coach.iron lee la suscripción de Iron Lab y no la de Norte; Ana
   (cliente) no lee ninguna.
4. apply_subscription_change dos veces con el mismo id de evento
   cambia el plan una sola vez y deja un solo 'billing.plan_changed'.
5. authenticated no puede llamar a apply_subscription_change.
6. get_billing_overview de coach.iron da sus plazas usadas reales;
   coach.norte no puede pedir la de Iron Lab.
```

### PR 5.2 — Base de datos: estado del negocio

```
TAREA: que el estado del negocio (al día, pago pendiente, suspendido,
cancelado) decida en la base de datos quién entra.
RAMA: db/estado-del-negocio
DECISIONES: D-055, D-fase5-8 y D-fase5-9.
REVISIÓN DE SEGURIDAD: cambia is_member, que usan todas las políticas.
No relaja nada: solo quita acceso. Lista en el PR cada política
afectada y pega el resultado de toda la batería pgTAP.
ZONAS PROTEGIDAS: supabase/ y database.types.ts (regenerado).
EMPIEZA: con el 5.1 fusionado.

INCLUYE:
1. tenants.status ya existe ('active', 'past_due', 'suspended',
   'canceled'). private.apply_subscription_change (5.1) lo mueve:
   active ↔ past_due; el proveedor, al agotar los reintentos, pasa a
   suspended; al cancelar y llegar al fin del periodo, canceled.
2. is_member: para los roles 'client' y 'staff' exige además que el
   negocio esté en 'active' o 'past_due'. El dueño no cambia: entra
   siempre (para pagar, exportar o borrar su cuenta).
3. Unirse con código y reactivar a un cliente con el negocio
   suspendido o cancelado: estado nuevo 'tenant_inactive' (el
   cliente no ve por qué; D-fase5-9).
4. get_my_spaces (o la que liste los espacios) devuelve también el
   estado del negocio, para que la app pinte la pantalla de
   "cuenta en pausa" sin otra consulta.
5. Tests pgTAP de todo lo de arriba.

NO INCLUYE: pantallas (5.9); borrar datos de un negocio cancelado
(5.17).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. Con Iron Lab en past_due, Ana sigue leyendo sus entrenos y
   sync_workout funciona.
2. Con Iron Lab en suspended, Ana no lee ni escribe nada de Iron Lab
   (entrenos, rutinas, peso); coach.iron sí lee sus clientes.
3. Con Iron Lab en suspended, unirse con IRONLAB1 devuelve
   'tenant_inactive' y no crea la fila.
4. Volver a active devuelve a Ana todo su acceso sin perder datos.
5. Los tests pgTAP que ya existían siguen en verde (pega el resumen).
```

### PR 5.3 — Dinero y plazas en core/billing

```
TAREA: la lógica pura de dinero y plazas que usarán las pantallas.
RAMA: feat/billing-modelo
DECISIONES: D-fase5-4 y D-fase5-10.
ZONAS PROTEGIDAS: src/core/billing.
EMPIEZA: ya (carril B).

INCLUYE:
1. money.ts: esquema Zod de un importe {amountCents: entero ≥ 0,
   currency: ISO 4217 en mayúsculas} y formatMoney(importe, idioma)
   con Intl.NumberFormat (sin decimales si son ,00). Nunca se opera
   con decimales: annualSavingCents(mensual, anual) en enteros.
2. seats.ts: seatUsage({active, max}) → {used, max, free, isFull,
   isOverLimit}; max null = sin límite. canAddClient y la regla de
   D-fase5-10 (por encima del límite no se archiva a nadie: solo no
   se puede añadir ni reactivar).
3. billing-overview-schema.ts: esquema Zod de lo que devuelve
   get_billing_overview (5.1), con el tipo sacado de z.infer.
4. README de core/billing actualizado (qué hay y qué falta).

NO INCLUYE: llamadas a Supabase ni pantallas (5.9).

CRITERIOS DE ACEPTACIÓN (tests unitarios):
1. formatMoney(2900 EUR, 'es') → "29 €"; (2950 EUR, 'es') → "29,50 €";
   (2900 USD, 'en') → "$29".
2. El esquema rechaza 29.5, -1 y 'eur'.
3. seatUsage({active: 31, max: 30}) → isOverLimit y canAddClient false.
4. npm run check en verde.
```

### PR 5.4 — Base de datos: códigos de prueba y clientes en prueba

```
TAREA: el código de prueba del coach y el cliente en prueba, que no
gasta plazas.
RAMA: db/pruebas-gratuitas
DECISIONES: D-ideas-5, D-ideas-8, D-ideas-9, D-fase5-11, D-fase5-12
y D-fase5-13.
ZONAS PROTEGIDAS: supabase/ y database.types.ts (regenerado).
EMPIEZA: con el 5.2 fusionado.

INCLUYE:
1. tenant_invites.trial_days smallint null (7 a 10; null = código
   normal). create_trial_invite(p_tenant_id, p_days): solo el dueño;
   un código de prueba activo por negocio, como el normal.
2. tenant_members.trial_ends_at timestamptz null. Al unirse con un
   código de prueba: trial_ends_at = ahora + días. No gasta plaza:
   todas las cuentas de plazas (base_schema y invites_and_memberships)
   cuentan solo los clientes activos con trial_ends_at null.
3. trial_usages (tabla de negocio: tenant_id, user_id, used_at,
   única (tenant_id, user_id)): "esta cuenta ya probó con este
   coach". Unirse con un código de prueba por segunda vez devuelve
   'trial_already_used'. private.purge_member_data NO la borra; el
   borrado de la cuenta sí (cascada de auth.users).
4. Pasar a cliente: si un cliente en prueba (o en sus 7 días para
   decidir) escribe el código normal, trial_ends_at pasa a null con
   la misma fila y todos sus datos. Si no hay plaza, 'plan_full' y no
   cambia nada.
5. Prueba caducada (ahora > trial_ends_at): is_member la trata como no
   activa (no lee ni escribe nada del negocio). get_trial_summary
   (p_tenant_id) es lo único que puede pedir: kilos levantados por
   semana, días entrenados, mejores series por ejercicio y su peso
   corporal si lo apuntó, más el contacto del coach y la fecha de
   borrado (trial_ends_at + 7 días). Solo sus filas.
6. tenants.contact_link text null (hasta 200 caracteres; https://,
   tel: o mailto:, con check). Lo cambia el dueño; lo leen sus
   miembros y get_trial_summary.
7. Cuando exista la IA, "en prueba" se sabrá con trial_ends_at no
   null (D-ideas-8): no se construye nada más aquí.

NO INCLUYE: el borrado automático (5.5); pantallas (5.7 y 5.8).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. Con Iron Lab lleno, un usuario nuevo entra con su código de prueba
   (no gasta plaza) y no entra con el normal ('plan_full').
2. La misma cuenta no repite prueba con Iron Lab; con Norte, sí.
3. Ana en prueba pasa a cliente con el código normal y conserva sus
   entrenos (mismo id).
4. Con la prueba caducada no lee sus entrenos; get_trial_summary sí
   le devuelve su resumen y nada de Bruno.
5. Tras purge_client_data, la misma cuenta sigue sin poder repetir
   prueba.
6. Un código de prueba con 6 u 11 días falla; Ana no puede crear uno.
```

### PR 5.5 — Base de datos: borrado automático de las pruebas que no contratan

```
TAREA: borrar solos, cada día, los datos de las pruebas que acabaron
hace más de 7 días sin contratar.
RAMA: db/borrado-de-pruebas
DECISIONES: D-ideas-5, D-fase5-12 y D-fase5-14.
CRÍTICO D-148 (borrar datos): SOLO con la línea de OK de P5-D9 en el
prompt. Sin ella, para. Solo local y staging. Producción nunca.
LIBRERÍA: extensión pg_cron, solo con el OK de P5-D10.
ZONAS PROTEGIDAS: supabase/ y database.types.ts (regenerado).
EMPIEZA: con el 5.4 fusionado.

INCLUYE:
1. private.purge_expired_trials(): para cada miembro con
   trial_ends_at + 7 días < ahora, private.purge_member_data (el del
   4.3a) y audit_log 'member.trial_purged' con el user_id (uuid) y
   nada más. Devuelve cuántos borró. Sin grant a nadie.
2. Tarea de pg_cron diaria (03:15 UTC) que la llama.
3. Si pg_cron no está disponible en el entorno, la migración no falla:
   crea la función, deja un aviso y el PR lo explica.
4. Tests pgTAP llamando a la función directamente (no se espera al
   cron).

NO INCLUYE: avisar por email antes del borrado (deuda).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. Una prueba acabada hace 8 días: no queda ninguna fila de esa
   persona en ese negocio, salvo trial_usages; hay 'member.trial_purged'.
2. Una prueba acabada hace 6 días y otra que pasó a cliente: no se
   tocan.
3. Sus datos en otros negocios siguen; su cuenta sigue.
4. Pega en el PR la línea de cron.job que crea la migración.
```

### PR 5.6 — Resumen de la prueba y proyecciones

```
TAREA: la lógica de los resúmenes que motivan al acabar la prueba.
RAMA: feat/resumen-de-prueba
DECISIONES: D-ideas-9 y D-fase5-15.
ZONAS PROTEGIDAS: ninguna (src/modules/progress/model).
EMPIEZA: con el 5.3 fusionado (carril B).

INCLUYE:
1. trial-summary.ts (en progress/model, funciones puras): a partir de
   los datos de get_trial_summary (esquema Zod propio, mismo contrato
   que el 5.4), calcula kilos levantados en total y por semana, días
   entrenados, el ejercicio que más mejoró y su mejora.
2. Proyección a 4 semanas como estimación prudente: progreso semanal
   observado, con un tope (D-fase5-15) y nunca más del 10 % de mejora
   en un mes. Sin datos suficientes (menos de 2 entrenos de ese
   ejercicio), no hay proyección. Igual con el peso corporal si hay
   al menos 2 registros.
3. Pesos en kg; la pantalla convierte con core/lib/units.
4. Las series de calentamiento (is_warmup) no cuentan (D-ideas-2).

NO INCLUYE: textos ni pantallas (5.8).

CRITERIOS DE ACEPTACIÓN (tests unitarios):
1. Un solo entreno: hay resumen y no hay proyección.
2. Sentadilla 100 → 110 kg en una semana: la proyección no pasa de
   110 kg × 1,10.
3. Un calentamiento de 140 kg no cambia nada.
4. npm run check en verde.
```

### PR 5.7 — Pantallas del coach: códigos de prueba, "En prueba" y "Cómo contactarme"

```
TAREA: que el coach cree su código de prueba, vea a quién tiene en
prueba y deje su contacto.
RAMA: feat/pruebas-coach
DECISIONES: D-ideas-5, D-ideas-9 y D-fase5-13.
ZONAS PROTEGIDAS: src/core/tenancy (api de los códigos y del
contacto) y src/core/i18n/locales.
EMPIEZA: con el 5.4 fusionado (y el 5.5 si tenía el OK).

INCLUYE:
1. En la pantalla de códigos de invitación, "Código de prueba": elige
   de 7 a 10 días, lo crea, lo copia y lo comparte como el normal.
   Explica en una frase que no gasta plazas.
2. Lista de clientes: los que están en prueba llevan "En prueba ·
   quedan N días" y, en sus 7 días para decidir, "Prueba terminada ·
   se borra en N días". No hay pestaña aparte.
3. Ajustes del coach: "Cómo contactarme" (enlace https, teléfono o
   email), validado con Zod igual que el check de la base de datos.
4. Un e2e nuevo.

NO INCLUYE: lo que ve el cliente (5.8).

CRITERIOS DE ACEPTACIÓN (e2e):
1. Como coach.iron: creo un código de prueba de 7 días y lo veo en la
   pantalla de códigos.
2. Un usuario nuevo entra con él y sale en la lista de coach.iron con
   "En prueba · quedan 7 días"; las plazas usadas no cambian.
3. "Cómo contactarme" con "hola" no se guarda; con
   https://wa.me/34600000000, sí.
4. Tests unitarios del cálculo de "quedan N días" (fechas en UTC en
   la base de datos, días en la zona del usuario, AGENTS §4).
```

### PR 5.8 — Pantallas del cliente en prueba y pantalla de cierre

```
TAREA: lo que ve quien está en prueba, y al acabarla.
RAMA: feat/pruebas-cliente
DECISIONES: D-ideas-5, D-ideas-9 y D-fase5-15.
ZONAS PROTEGIDAS: src/core/i18n/locales.
EMPIEZA: con el 5.7 y el 5.6 fusionados.

INCLUYE:
1. Durante la prueba: un aviso discreto en el inicio del cliente
   "Prueba con [coach] · quedan N días".
2. Prueba caducada: la carcasa del cliente lleva a la pantalla de
   cierre. Resumen del 5.6 (las proyecciones con la palabra
   "estimación", nunca como promesa), el texto de D-ideas-9 con los
   días que quedan antes del borrado, el botón de contacto del coach
   (si no hay, no sale) y "Tengo el código de mi coach" (lleva a
   /join). El resto de la navegación se ve en gris y no se abre.
3. Con 'trial_already_used' al unirse: mensaje traducido propio.
4. Un e2e nuevo.

NO INCLUYE: notificaciones ni emails de aviso (deuda).

CRITERIOS DE ACEPTACIÓN (e2e):
1. Un cliente en prueba ve "quedan N días" en su inicio.
2. Con la prueba caducada (el test la caduca con SQL en la base
   local), ve el resumen y no puede abrir "Entrenar".
3. Escribe IRONLAB1: vuelve a su inicio normal con su historial.
4. Tests unitarios de la pantalla: sin contacto no sale el botón.
```

### PR 5.9 — Pantalla "Plan y facturación" y avisos del estado del negocio

```
TAREA: que el coach vea su plan y sus plazas, y que coach y clientes
vean qué pasa si el negocio no está al día.
RAMA: feat/plan-y-facturacion
DECISIONES: D-fase5-5, D-fase5-6, D-fase5-8, D-fase5-9 y D-fase5-10.
ZONAS PROTEGIDAS: src/core/billing (api y hooks) y
src/core/i18n/locales.
EMPIEZA: con el 5.8 y el 5.3 fusionados.

INCLUYE:
1. Ajustes del coach → "Plan y facturación": plan actual, plazas
   usadas de las máximas (barra), estado y fin del periodo, con
   get_billing_overview validado con el esquema del 5.3.
2. En la web: los planes y precios activos (mensual y anual, con el
   ahorro anual en céntimos) y "Cambiar de plan" desactivado con
   "Muy pronto" mientras el flag billing_checkout esté apagado
   (migración: flag nuevo, apagado). En la app del móvil: solo plan y
   plazas, "Se gestiona desde la web", sin precios ni enlaces.
3. Pago pendiente (past_due): aviso arriba para el coach, nunca para
   sus clientes.
4. Suspendido o cancelado: el dueño va a "Plan y facturación" con el
   aviso; un cliente ve "[Coach] tiene la cuenta en pausa" con la
   marca de ATHLETE CORE y las salidas de D-055 (otro código, crear
   negocio, cerrar sesión).
5. Plazas: con el plan lleno o por encima, "Añadir cliente" y
   "Reactivar" explican por qué no se puede (D-fase5-10).
6. Un e2e nuevo.

NO INCLUYE: cobrar (5.15); portal de facturas (5.16).

CRITERIOS DE ACEPTACIÓN (e2e y unitarios):
1. Como coach.iron en la web: veo mi plan, mis plazas y los precios
   del seed formateados ("29 €").
2. Con la plataforma 'android' simulada: no aparece ningún precio.
3. Con Iron Lab en suspended (SQL en la base local), Ana ve la
   pantalla de cuenta en pausa; coach.iron llega a "Plan y
   facturación".
4. Con Iron Lab en past_due, Ana no ve ningún aviso.
```

### PR 5.10 — Borradores legales v3: suscripción, reembolsos, pruebas e IA

```
TAREA: los borradores para el abogado de lo que añade la Fase 5.
RAMA: docs/legal-v3
DECISIONES: D-060, D-fase4-18, D-fase5-5 y D-fase5-17.
ZONAS PROTEGIDAS: ninguna (docs/referencia/).
EMPIEZA: con el 5.6 fusionado (carril B) y el 4.8 fusionado.

INCLUYE (en docs/referencia/legal-v3/, marcados BORRADOR):
1. Condiciones de suscripción para coaches: planes por número de
   clientes, renovación automática, cambio de plan, cancelación al
   final del periodo, pago pendiente y suspensión (D-fase5-8), y qué
   pasa con los datos al cancelar (hueco para P5-D7).
2. Reembolsos (aplazado del 4.8): propuesta y huecos donde decide el
   propietario.
3. Pruebas gratuitas del coach: lo que acepta quien entra con un
   código de prueba, el borrado a los 7 días (D-ideas-5) y por qué se
   guarda "esta cuenta ya probó" (trial_usages).
4. IA (para adelantar al abogado, D-ideas-1): Google como encargado
   del tratamiento, ampliación del consentimiento de salud (D-126)
   para mandar datos a la IA y "tu coach puede leer esta
   conversación" (D-ideas-19).
5. Una lista de preguntas concretas para el abogado.

NO INCLUYE: pasarlos a la app ni subir la versión aceptada (después
de P5-4).

CRITERIOS DE ACEPTACIÓN: npm run format:check en verde; ningún
importe real (los huecos dicen "[precio, P5-D2]").
```

### PR 5.11 — Guía del proveedor de pagos

```
TAREA: la guía para que el propietario monte el proveedor de pagos
cuando decida (P5-3).
RAMA: docs/guia-pagos
DECISIONES: D-fase5-1, D-fase5-3 y D-fase5-5.
ZONAS PROTEGIDAS: ninguna (docs/referencia/).
EMPIEZA: con el 5.10 fusionado.

INCLUYE: docs/referencia/guia-pagos.md, para un no programador, con
la opción recomendada en P5-D5 y huecos si decide otra: crear la
cuenta en modo de prueba, activar impuestos automáticos, crear un
producto por plan y un precio por intervalo y moneda (con la tabla de
plan_prices al lado), configurar el portal del cliente (cancelar al
final del periodo, sin bajar a un plan con menos plazas que clientes
activos), crear el webhook hacia la función de Supabase del 5.15,
dónde se guardan las claves (secretos de Supabase, nunca en el
repositorio ni en .env de la app) y cómo comprobar todo con una
tarjeta de prueba del proveedor.

CRITERIOS DE ACEPTACIÓN: ninguna clave ni valor real; npm run
format:check en verde.
```

### PR 5.12 — Staging: migraciones de la Fase 5

```
TAREA: aplicar en staging las migraciones de la Fase 5 y pasar los
tests contra staging, como el 4.10.
RAMA: docs/staging-fase-5
DECISIONES: D-fase5-16 y docs/cambios/staging-migracion-22.md.
CRÍTICO D-148: SOLO con la línea de OK de P5-D9 (incluye el borrado
automático del 5.5). Producción nunca: comprueba con supabase
projects list que el ref enlazado es el de athlete-core-staging
(udlqahiitcjsnldypqal). Si es otro, para.
EMPIEZA: con 5.1, 5.2, 5.4, 5.5 y 5.9 fusionados.

INCLUYE: dry-run (solo las migraciones de la Fase 5), push, supabase
test db contra staging y docs/cambios/staging-fase-5.md con el
resultado. Sin sesión de la CLI o sin la contraseña de la base de
datos, para: queda como tarea del propietario (P5-5).

CRITERIOS DE ACEPTACIÓN: pegados el dry-run, el push y "Result:
PASS".
```

### PR 5.13 — Resumen de la Fase 5

```
TAREA: resumir docs/cambios de la Fase 5 en CONTEXTO.md y
docs/ESTADO.md (D-153) y marcar lo hecho en PROMPTS §9.
RAMA: docs/resumen-fase-5
EMPIEZA: con los PR 5.1 a 5.12 fusionados.

INCLUYE: la Fase 5 en ESTADO con lo hecho, lo bloqueado (5.14 a 5.17)
y la lista P5-x; P-05 cerrado en lo que haya decidido el propietario;
"Qué ven los miembros de un negocio suspendido" fuera de los
bloqueos (D-fase5-9); CONTEXTO con "Siguiente tarea".

CRITERIOS DE ACEPTACIÓN: CONTEXTO.md por debajo de 80 líneas;
npm run format:check en verde.
```

### PR 5.14 a 5.17 — Bloqueados (no se lanzan hoy)

- **5.14 — Precios reales (D-fase5-3).** Espera a P5-D1 a P5-D4. Migración nueva con los planes de coach decididos (hasta 500 clientes, D-ideas-15) y sus precios en céntimos por moneda e intervalo; los clientes de los negocios de prueba del seed se recolocan si cambian las claves. Los negocios que ya existen pasan al plan equivalente, sin perder plazas.
- **5.15 — Cobro con el proveedor (D-fase5-1, D-fase5-3).** Espera a P5-3 (cuenta en modo de prueba) y a P5-D5. Dos funciones de Supabase (Edge Functions) en `supabase/functions/`: `billing-checkout` (con la sesión del dueño, crea la sesión de pago del proveedor para un `plan_prices.id`) y `billing-webhook` (comprueba la firma, guarda el evento en `private.billing_events` y llama a `private.apply_subscription_change`). Las claves, solo en los secretos de Supabase. Enciende el flag `billing_checkout` solo en staging. La librería del proveedor para Deno necesita el OK en el prompt.
- **5.16 — Portal de facturación y facturas.** Espera al 5.15. "Gestionar mi suscripción" (portal del proveedor) y lista de facturas, solo en la web.
- **5.17 — Datos de un negocio cancelado.** Espera a P5-D7 y es **crítico** (borra datos). Lo que decida el propietario: plazo de conservación, aviso al dueño antes de borrar y borrado del negocio entero con la lógica de `delete_my_account` (4.3b).
- **Cobros del coach a sus clientes:** no está en esta fase si el propietario acepta la recomendación de P5-D8 (pasa a la Fase 6).

---

### Tareas del propietario

Pasos manuales y decisiones que los agentes no pueden hacer (D-fase5-1). Las decisiones P5-Dx, con la recomendación de Claude, están en `docs/cambios/fase-5-diseno.md`.

| Tarea | Pasos exactos | Desbloquea |
|---|---|---|
| **P5-1 · Hablar de precios con los pilotos** | Con los 3–5 coaches de P4-12, la pregunta 11 de D-070: cuántos clientes llevan, cuánto pagan hoy por su herramienta y qué pagarían. Apuntar las respuestas en un archivo de `docs/cambios/`. | P5-D1 a P5-D4 con datos |
| **P5-2 · Asesor fiscal** | Con el asesor: alta en el IVA de ventas a otros países de la UE (OSS) o dejarlo en manos del proveedor, facturas, y si los precios se enseñan con o sin IVA (P5-D4). | P5-D4 y P5-D5 |
| **P5-3 · Cuenta del proveedor de pagos** | Seguir `docs/referencia/guia-pagos.md` (5.11) en **modo de prueba**: crear la cuenta, productos y precios, portal y webhook; guardar la clave secreta de prueba y el secreto del webhook en los secretos de Supabase de staging (`supabase secrets set`), nunca en el repositorio. Avisar a un agente con el nombre de cada secreto (no su valor). | 5.15 y 5.16 |
| **P5-4 · Abogado** | Darle `docs/referencia/legal-v3/` (5.10). Con sus cambios, un agente los pasa a la app y sube la versión de los términos (D-060). | Cobrar al primer coach; la IA más adelante |
| **P5-5 · Supabase de staging y de producción** | Si el 5.12 no pudo: `supabase link --project-ref udlqahiitcjsnldypqal`, `supabase db push --remote` y `supabase test db`. Antes de cobrar al primer coach: aplicar tú mismo las migraciones en producción y comprobar que `pg_cron` está activo allí (Database → Extensions). | Funciones de la Fase 5 en staging; cobrar de verdad |
| **P5-6 · Cuenta de pago de Gemini** | Para la fase de nutrición, no para esta: crear la clave de la API de pago de Google AI y comprobar en sus condiciones que en ese nivel no usa los datos para entrenar (D-ideas-1). Guardarla solo en los secretos de Supabase. | Diseño de la fase de nutrición e IA |
| **P5-7 · Pasar a cobrar de verdad** | Cuando 5.15 funcione en staging y el abogado haya aprobado los textos: activar la cuenta real del proveedor, crear los precios reales, poner las claves reales en los secretos de **producción** (solo tú) y encender `billing_checkout`. | Primer cobro |
| **P5-8 · Prueba completa** | Al cerrar la fase, como coach y como cliente, en la web y en Android: crear un código de prueba, entrar con él, caducarlo, ver la pantalla de cierre, pasar a cliente con el código normal, ver "Plan y facturación" y comprobar que la app del móvil no enseña precios. Lista de cambios para un lote de arreglos. | Cierre de la fase |

---

## 10. Fase 6 — Crecimiento

> **Estado a 2026-12-07:** hechos 6.1 a 6.4 y 6.12 (marcas de la tabla). **Abiertos y apagados** esperando el OK P6-3: 6.5 (PR 163), 6.6 (164), 6.8 (165), 6.9 (168) y el 6.7 (166, apilado). Bloqueados: Alumni (6.10, 6.11, 6.15), 6.14 y 6.16. Para ponerse al día en staging: `docs/cambios/staging-al-dia.md`. Tareas del propietario: `docs/PANEL-PROPIETARIO.md`.

El diseño y sus decisiones están en `docs/cambios/fase-6-diseno.md` (D-fase6-1 a D-fase6-13 y 16 a 18). Son **11 PR de Claude** para lanzar y **5 bloqueados** (6.10, 6.11, 6.14, 6.15 y 6.16). Los números 6.10 y 6.11 se conservan para el Modo Alumni. Nada toca producción ni cobra dinero de verdad.

| PR | Qué hace | Rama | Base local | Carpetas que toca | Crítico D-148 |
|---|---|---|---|---|---|
| 6.1 | Tarjetas de récords: lógica | `feat/tarjetas-modelo` | No | `progress` (`model/`) · hecho (#154) | No |
| 6.2 | Tarjetas de récords: dibujar y compartir | `feat/tarjetas-compartir` | Sí (e2e) | `progress`, `e2e/` · hecho (#156, pulido #161) | No |
| 6.3 | Textos para el abogado y normas de las tiendas | `docs/legal-fase-6` | No | `docs/referencia/` · hecho (#150) | No |
| 6.4 | Guía de cobros a terceros | `docs/guia-cobros-coach` | No | `docs/referencia/` · hecho (#151) | No |
| 6.5 | BD: pase para un amigo y @usuario | `db/pase-amigo` | Sí | `supabase/`, `src/core/tenancy` | **Sí** · P6-3 · PR 163 abierto |
| 6.6 | BD: libro de saldo y embajadores | `db/embajadores` | Sí | `supabase/` | **Sí** · P6-3 · PR 164 abierto |
| 6.7 | Pantallas del pase, el @usuario y embajadores | `feat/pase-y-embajadores` | Sí (e2e) | `clients`, `progress`, `src/app`, `src/core/tenancy`, `src/core/billing`, `src/core/i18n/locales`, `e2e/` | No · PR 166 abierto |
| 6.12 | Staging: migraciones a aplicar (documento) | `docs/staging-fase-6` | No | Solo `docs/cambios/` · hecho (#167) | No |
| 6.13 | Resumen de la Fase 6 | `docs/resumen-fase-6` | No | `CONTEXTO.md`, `docs/ESTADO.md`, marcas de §10 | No |
| 6.8 | BD: cuotas de los clientes y estado de pago | `db/cobros-clientes` | Sí | `supabase/` | **Sí** · P6-3 · PR 165 abierto |
| 6.9 | Pantallas de cuotas | `feat/cobros-clientes` | Sí (e2e) | `clients`, `src/app`, `src/core/billing`, `src/core/tenancy`, `src/core/flags`, `src/core/i18n/locales`, `e2e/` | **Sí** · P6-3 · PR 168 abierto |
| 6.10 | **Bloqueado:** Modo Alumni, base de datos | — | — | — | P6-2 (D-fase6-13) |
| 6.11 | **Bloqueado:** Modo Alumni, pantallas | — | — | — | P6-2 |
| 6.14 | **Bloqueado:** funciones del proveedor para los cobros del coach | `feat/cobros-proveedor` | Sí | `supabase/functions/` | Sí · P6-1, P6-2, 5.15, 6.8 |
| 6.15 | **Bloqueado:** compra del Modo Alumni | — | — | — | P6-2, 6.10 |
| 6.16 | **Bloqueado:** aplicar el saldo a las facturas | `feat/saldo-facturas` | Sí | `supabase/functions/` | Sí · 5.15 |

6.14 a 6.16 no se pueden construir ni probar sin la cuenta del proveedor.

### Orden de ejecución (D-fase6-4 y D-fase6-5)

| Carril | Orden | Cuándo empieza |
|---|---|---|
| **C** (sin `supabase/`) | 6.1 → 6.2 → 6.3 → 6.4 | Con el 5.5 (#149) en `main`. El 6.2, sin otro PR usando la base local |
| **D** (base de datos y pantallas) | 6.5 → 6.6 → 6.7 → 6.8 → 6.9 → 6.12 → 6.13 | Con lo fusionado (como mínimo el 5.5) y sin otro chat usando la base local |

- **Ramas apiladas** 6.5 → 6.6 → 6.7 → 6.8 → 6.9: cada una sale de la anterior (el 6.5, de `main`), su PR apunta a ella y cada función se redefine desde su última versión en la pila. Se fusionan en ese orden.
- 6.5, 6.6, 6.8 y 6.9 **se quedan abiertos sin fusionar** hasta P6-3; el 6.7 se construye ya y se fusiona después del 6.5 y el 6.6. El chat dice "PR N listo, esperando el OK del propietario" y sigue con el siguiente.
- El carril D no espera al 5.14 ni al 5.17 (los desbloquea `docs/cambios/fase-5-decisiones-delegadas.md`, del carril A); el 5.17 quedará abierto esperando el OK del propietario.
- **Antes de fusionar un PR que quedó abierto** (también el 5.17): actualizarlo desde `main` sin `push --force`, **reescribir las funciones que redefine desde la última versión fusionada** (renombrar la migración no basta), marca de tiempo posterior a la última de `main`, `npm run db:types` y **todos** los pgTAP en verde.
- 6.12 y 6.13 salen de `main`, dicen qué queda abierto y el 6.13 espera también al carril C.

### Lo que dan por hecho todos los bloques

- Como en §9: cabecera de §0, archivo `docs/cambios/6.x-<nombre>.md` con decisiones `D-6.x-<n>`, `gh pr list` y `git worktree list` antes de empezar, criterios comprobados con tests, textos en `en` y `es`, botones de 44 px, 4 estados, datos inventados, sin librerías nuevas, producción nunca.
- Cada dato nuevo de una persona entra en la misma migración en `purge_member_data`, `export_my_data` y `delete_my_account`, con su pgTAP (D-fase6-16).
- Los e2e usan un negocio propio (`createTestBusiness`) y encienden el flag solo para él en `tenant_features` con `e2e/local-sql.ts`; nunca Iron Lab.
- Base de datos: AGENTS.md §5 (`tenant_id`, RLS, claves compuestas, índices, pgTAP de aislamiento), funciones `security definer` con `search_path = ''`, tipos con `npm run db:types`. Una migración fusionada no se edita.
- Dinero en céntimos más moneda (D-fase5-4). Los flags se comprueban en la base de datos (D-fase6-2). La app instalada, sin precios ni enlaces de pago (D-fase6-3).
- `git push` y `npm run check`, desde PowerShell.

---

### PR 6.1 — Tarjetas de récords: lógica

```
TAREA: decidir en código puro qué tarjetas puede compartir un cliente
y qué se pinta en cada una.
RAMA: feat/tarjetas-modelo
DECISIONES: D-129, D-130, D-fase6-6 y D-fase6-7.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: con el 5.5 (#149) fusionado.

INCLUYE (src/modules/progress/model/):
1. share-card.ts: a partir del historial, las tarjetas disponibles
   (récord de peso y de RM estimado por ejercicio; racha de 4 y 12
   semanas; 10, 25, 50 y 100 entrenos).
2. share-card-layout.ts: de una tarjeta y la marca, la lista de
   elementos a pintar en 1080x1920 (texto, posición, papel del color).
   Los textos entran ya traducidos y los pesos ya en kg o lb.

NO INCLUYE: canvas, pantallas ni base de datos.

CRITERIOS DE ACEPTACIÓN (Vitest):
1. Los calentamientos y las series sin hacer no dan tarjeta.
2. Un ejercicio de peso corporal solo da tarjeta de lastre y
   repeticiones: ninguna de RM estimado, y ni el total, ni el peso
   corporal, ni un número derivado de ellos aparece en la tarjeta.
3. La entrada de la tarjeta no tiene campos de nombre del cliente,
   notas ni medidas.
4. Sin @usuario y sin logo, la tarjeta sale con las iniciales.
5. Un nombre de ejercicio de 80 caracteres no se sale del ancho.
```

### PR 6.2 — Tarjetas de récords: dibujar y compartir

```
TAREA: que el cliente genere la imagen y la comparta.
RAMA: feat/tarjetas-compartir
DECISIONES: D-116, D-130, D-fase6-6 y D-fase6-7.
ZONAS PROTEGIDAS: ninguna (usa shareOrDownloadFile de core/native sin
cambiarlo).
EMPIEZA: con el 6.1 fusionado.

INCLUYE:
1. En "Progreso" del cliente, "Compartir" en cada récord y logro, con
   vista previa y 4 estados.
2. Dibujo con canvas con los colores y el logo de la marca; PNG; en la
   app, menú de compartir; en la web, descarga.
3. Con la motivación apagada por el dueño (D-130), no sale nada.

NO INCLUYE: @usuario (6.5/6.7); botón al acabar el entreno (módulo
workouts, que no puede importar de progress).

CRITERIOS DE ACEPTACIÓN:
1. e2e como Ana: compartir un récord descarga un PNG de 1080x1920.
2. Test: si el logo falla al cargar, se dibujan las iniciales.
3. Test: motivación apagada, no hay botón "Compartir".
4. Test con la app nativa simulada: se llama a shareOrDownloadFile y
   una cancelación no enseña error.
```

### PR 6.3 — Documentos para el abogado y las tiendas

```
TAREA: textos borrador y preguntas de la Fase 6.
RAMA: docs/legal-fase-6
DECISIONES: D-fase6-8 a D-fase6-13.
EMPIEZA: con el 6.2 fusionado (carril C).

INCLUYE (docs/referencia/legal-fase-6/): condiciones de embajadores,
del pase, de los cobros del coach (quién vende, impuestos,
devoluciones, 0 % de comisión) y del Modo Alumni (qué ve el coach,
consentimiento), preguntas numeradas, y las normas de pago vigentes de
Apple y Google aplicables a Alumni, con enlace y fecha de consulta; lo
que no se pueda confirmar se dice.

NO INCLUYE: cambiar textos de la app ni la versión de términos.

CRITERIOS DE ACEPTACIÓN: todo marcado como borrador; ningún importe
presentado como decidido; npm run format:check en verde.
```

### PR 6.4 — Guía de cobros a terceros

```
TAREA: pasos para que el propietario prepare los cobros del coach en
modo de prueba (P6-1).
RAMA: docs/guia-cobros-coach
DECISIONES: D-fase6-11 y D-fase6-12.
EMPIEZA: con el 6.3 fusionado.

INCLUYE: docs/referencia/guia-cobros-coach.md, como la guía del 5.11:
cuentas conectadas, cobro directo sin comisión, avisos de cuentas
conectadas por un endpoint y un secreto aparte que nunca llaman a las
funciones de saldo ni de suscripción de la plataforma, avisos necesarios y
cómo se traducen a active, past_due y unpaid, y nombres de los
secretos (nunca valores).

CRITERIOS DE ACEPTACIÓN: ningún secreto ni clave; dice qué bloques
quedan para el 6.14; npm run format:check en verde.
```

### PR 6.5 — BD: pase para un amigo y @usuario (crítico)

```
TAREA: que un cliente pueda crear un pase de 7 días si su coach lo
permite.
RAMA: db/pase-amigo
DECISIONES: D-ideas-9, D-fase5-11, D-fase5-12 y D-fase6-2, 5, 8, 16,
17 y 18.
ZONAS PROTEGIDAS: supabase/, database.types.ts y src/core/tenancy
(solo para que las consultas del código de prueba y del normal
excluyan los pases). CRÍTICO: el PR no se fusiona sin P6-3.
EMPIEZA: carril D (D-fase6-4); la rama sale de main.

INCLUYE: flag friend_pass (apagado); columna del negocio para el
ajuste (solo el dueño); invited_by en el código y en el miembro (on
delete set null); create_friend_pass y get_my_friend_pass;
create_trial_invite no toca los pases; preview_invite y
join_tenant_with_code comprueban flag, ajuste y que quien invitó sigue
siendo cliente activo con acceso; tras bloquear el negocio, consumir el
pase con update ... where is_active returning; quien ya es miembro no
lo gasta; fetchTrialInvite y getInviteCode excluyen pases;
tenants.instagram_handle (grant de update solo de esa columna, con la
política del dueño, y lectura para los miembros del negocio: la usan
los ajustes y la tarjeta del 6.7); purga, exportación y borrado de
cuenta.

NO INCLUYE: pantallas; descuentos.

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. Sin flag, sin ajuste o sin private.trial_purge_active(),
   create_friend_pass falla.
2. En prueba, archivado o de otro negocio: no puede crear.
3. Apagar el flag o el ajuste después de crearlo, o dar de baja a
   quien invitó, deja el pase sin valor.
4. Un solo uso: el segundo canje falla. Dos activos, o dos usados en
   30 días, imposible.
5. Crear el código de prueba del coach no desactiva pases, y la
   consulta del coach no los devuelve.
6. Quien entra: trial_ends_at a 7 días, sin gastar plaza; quien ya
   probó, trial_already_used.
7. Un cliente no lee los pases ni invitados de otro; ni staff ni
   cliente cambian el ajuste.
8. Purgar o borrar a quien invitó vacía invited_by y apaga su pase; la
   exportación lo incluye.
9. instagram_handle: solo el dueño lo cambia; los miembros del
   negocio lo leen y otro negocio no.
```

### PR 6.6 — BD: libro de saldo y embajadores (crítico)

```
TAREA: apuntar quién invitó a qué coach y el saldo que gana.
RAMA: db/embajadores
DECISIONES: D-fase5-4, D-fase5-7 y D-fase6-2, 5, 9, 10 y 16.
ZONAS PROTEGIDAS: supabase/ y database.types.ts. Si hace falta una
excepción de ARQUITECTURA §8, anótala en el PR: entra en el OK de
P6-3. CRÍTICO: no se fusiona sin P6-3.
EMPIEZA: con el 6.5 construido; la rama sale de db/pase-amigo.

INCLUYE: flag coach_referrals (apagado); códigos, invitaciones y
private.credit_entries (RLS activado, sin acceso directo);
claim_referral (dueño); get_referral_overview (solo dueño y con flag:
el código propio, creándolo si no existe y solo si el negocio es de
pago; can_claim calculado en la base con las mismas reglas que
claim_referral; cuántos invitados, saldo y apuntes, sin datos de
ellos); private.record_referral_credit por
cobro, reembolso y contracargo; test pgTAP.

NO INCLUYE: restar el saldo de una factura (6.16).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. claim_referral falla: sin flag, a sí mismo, siendo miembro del
   negocio que invita, con más de 30 días, habiendo pagado (según
   billing_events y tenant_subscriptions), dos veces o pasado el tope
   de intentos.
2. Cobro de 2900 sin impuestos suma 580; con impuestos o saldo
   aplicado, solo cuenta lo cobrado sin ellos. Repetirlo no suma.
3. Reembolso parcial resta su 20 %; repetidos nunca restan más de lo
   abonado; el de un cobro que no sumó no resta; si llega antes que su
   cobro, el resultado final es el mismo. Contracargo igual.
4. Mes 13 desde el primer cobro: no suma. Invitador sin plan de pago
   en ese momento: no suma. Dos monedas: dos saldos.
5. get_referral_overview no devuelve ids ni nombres del invitado.
6. authenticated no escribe saldo ni llama a la función privada; otro
   negocio no lee nada.
7. get_referral_overview: un negocio de pago recibe su código (el mismo
   al repetir) y uno sin pago no tiene; can_claim es false cuando
   claim_referral fallaría y true cuando funcionaría; staff, cliente y
   flag apagado: falla.
```

### PR 6.7 — Pantallas del pase, el @usuario y embajadores

```
TAREA: las pantallas de lo que hicieron el 6.5 y el 6.6.
RAMA: feat/pase-y-embajadores
DECISIONES: D-fase6-3, 6, 8, 10 y 17.
ZONAS PROTEGIDAS: src/core/tenancy, src/core/billing y
src/core/i18n/locales.
EMPIEZA: con el 6.2 fusionado y el 6.6 construido; la rama sale de
db/embajadores (apilada) y se fusiona después del 6.5 y el 6.6.

INCLUYE: cliente, "Invita a un amigo" (get_my_friend_pass); coach, el
interruptor, quién invitó a quién, el @usuario en Ajustes (y en la
tarjeta), "Invita a otro coach" con su saldo (importes solo en la web)
y el campo "Código de otro coach" (solo dueño, con flag y mientras se
pueda reclamar), con sus errores.

CRITERIOS DE ACEPTACIÓN (e2e con negocios propios):
1. Un cliente crea un pase, una cuenta nueva entra y el coach ve quién
   la invitó.
2. El negocio A comparte su código, el B lo aplica y A ve 1 invitado.
3. Con los flags apagados no aparece nada.
4. Con la app nativa simulada, embajadores no enseña importes.
5. Un @usuario no válido se rechaza con mensaje traducido.
```

### PR 6.8 — BD: cuotas de los clientes y estado de pago (crítico, de los últimos)

```
TAREA: cuotas de cada coach y estado de pago de cada cliente, sin
proveedor.
RAMA: db/cobros-clientes
DECISIONES: D-fase5-4, D-fase5-7 y D-fase6-2, 5, 11, 12, 16, 17 y 18.
ZONAS PROTEGIDAS: supabase/ y database.types.ts. CRÍTICO: solo local,
flag apagado; el PR queda ABIERTO hasta P6-3.
EMPIEZA: con el 6.7 construido; la rama sale de
feat/pase-y-embajadores.

INCLUYE: flag client_payments (apagado); cuenta conectada de cada
negocio; cuotas (céntimos y moneda) y suscripción de cada cliente
(tenant_id, claves compuestas, RLS);
private.apply_client_payment_change (idempotente, con event_at, deriva
el negocio de la cuenta conectada); columna "bloquear si no paga";
is_member excluye al unpaid solo con flag y ajuste; my_spaces devuelve
estado y bloqueo propios; lectura de la suscripción propia sin
is_member; cola "cancelar en el proveedor" al dar de baja, salir,
purgar o borrar la cuenta; purga y exportación.

NO INCLUYE: cobrar (6.14).

CRITERIOS DE ACEPTACIÓN (pgTAP):
1. Sin flag o sin ajuste, un unpaid sigue entrando.
2. Con ambos, no lee ni escribe; al volver a active, todo vuelve.
3. past_due y quien no tiene cuota no se bloquean.
4. El bloqueado puede leer su estado, my_spaces, leave_coach,
   export_my_data, delete_my_account y withdraw_health_consent.
5. Un aviso de una cuenta conectada no toca clientes de otro negocio;
   repetido o viejo, no cambia nada.
6. Un cliente solo lee lo suyo y no cambia su estado; ni staff ni
   cliente cambian el ajuste; otro negocio no lee nada.
7. Dar de baja, salir, purgar y borrar cuenta (cliente y dueño) dejan
   la cancelación en la cola, sin datos personales.
8. Todos los tests anteriores siguen pasando.
```

### PR 6.9 — Pantallas de cuotas (crítico, el último)

```
TAREA: el coach define cuotas y ve quién va al día; el cliente ve su
estado.
RAMA: feat/cobros-clientes (sale de db/cobros-clientes; su PR apunta
a esa rama).
DECISIONES: D-fase6-3, 5, 11, 12 y 17.
ZONAS PROTEGIDAS: src/core/billing, src/core/tenancy (Membership y
useTenantAccess con un acceso nuevo), src/core/flags si hace falta y
src/core/i18n/locales. No se fusiona sin P6-3.
EMPIEZA: con el 6.8 construido.

INCLUYE: en la web, cuotas, estado de cada cliente e interruptor;
conectar cuenta y pagar desactivados ("Muy pronto"); pantalla del
cliente bloqueado como la de D-055, con acceso a su cuenta; el acceso
nuevo en la clave de flags y consentimiento (como D-5.9-6).

CRITERIOS DE ACEPTACIÓN (e2e con negocio propio):
1. Con el flag apagado no aparece nada.
2. Con datos inventados en SQL, past_due ve el aviso y unpaid con
   bloqueo ve la pantalla sin errores de carga; al volver a active,
   entra sin reiniciar.
3. Con la app nativa simulada no hay importes, botones ni enlaces.
```

### PR 6.10 y 6.11 — Modo Alumni: bloqueados

No se construyen en esta tanda (D-fase6-13). Esperan P6-2 y un rediseño que cumpla sus seis requisitos.

### PR 6.12 — Staging

```
TAREA: dejar escrito qué migraciones de la Fase 6 tiene que aplicar el
propietario en staging y cómo comprobarlas. No enlazar la CLI.
RAMA: docs/staging-fase-6
EMPIEZA: tras el 6.7 (o cuando se sepa que espera el OK). Lista las
migraciones fusionadas y, aparte, las de PR abiertos (sin aplicar).
CRITERIOS DE ACEPTACIÓN: lista las migraciones por nombre y los pasos;
npm run format:check en verde.
```

### PR 6.13 — Resumen de la Fase 6

```
TAREA: llevar la fase a CONTEXTO.md y docs/ESTADO.md y marcar §10.
RAMA: docs/resumen-fase-6
EMPIEZA: con los carriles C y D terminados hasta donde se pueda.
INCLUYE: lo hecho, lo bloqueado y por qué, las decisiones [Negocio]
para revisar (P6-D2), y quitar de la Fase 6 los retos (D-fase6-1).
CRITERIOS DE ACEPTACIÓN: CONTEXTO.md por debajo de 80 líneas; npm run
format:check en verde.
```

### PR 6.14 a 6.16 — Bloqueados

- **6.14 · Cobros del coach con el proveedor.** Alta de la cuenta conectada, pago y webhook (endpoint y secreto propios) que llama a `private.apply_client_payment_change`. Debe procesar la cola "cancelar en el proveedor" y, para embajadores, comparar el cliente o medio de pago y poder anular apuntes. Espera P6-1, P6-2, el 5.15 y el 6.8 fusionado.
- **6.15 · Compra del Modo Alumni.** Espera P6-2 y el rediseño; su cobro se para si el negocio queda suspendido, cancelado o borrado.
- **6.16 · Saldo a favor en las facturas.** Espera el 5.15; con la misma comprobación de abuso.

### Tareas del propietario

P6-1 a P6-4 y P6-D2: la tabla está en `docs/cambios/fase-6-diseno.md`.

---

## 11. Fase 7 — Copiloto del coach (sin IA)

El diseño y sus decisiones están en `docs/cambios/fase-7-diseno.md` (D-fase7-1 a D-fase7-14, todas decididas por Claude por delegación del propietario, 2026-12-20). Son **7 PR**: un resumen calculado de cada cliente en su ficha, dos avisos nuevos en el radar de abandono y el arreglo de la racha. Sin IA, sin pagos, sin cuentas, sin tablas nuevas y sin tocar producción. Ninguno es crítico de D-148.

| PR | Qué hace | Rama | Base local | Carpetas que toca | Crítico D-148 |
|---|---|---|---|---|---|
| 7.1 | Flag `insights`, módulo vacío y dependencias | `feat/insights-base` | Sí (migración) | `supabase/migrations/`, `supabase/README.md`, `src/modules/insights/`, `src/modules/index.ts`, `docs/ARQUITECTURA.md` §6, `eslint.boundaries.js` | No (revisa Claude: toca `supabase/`) |
| 7.2 | Objetivo semanal, cumplimiento y huecos | `feat/objetivo-semanal` | No | `programs` (`model/`, `index.ts`) | No |
| 7.3 | Radar: avisos nuevos y consulta de 12 semanas | `feat/radar-abandono` | No | `programs` (avisos) | No |
| 7.4 | Resumen del cliente: lógica | `feat/resumen-modelo` | No | `insights` (`model/`) | No |
| 7.5 | Resumen del cliente: pestaña | `feat/resumen-pestana` | Sí (e2e) | `insights`, `src/modules/index.ts`, `e2e/` | No |
| 7.6 | La racha cuenta con el objetivo de la rutina | `fix/racha-objetivo-rutina` | No | `progress` | No |
| 7.7 | Resumen de la Fase 7 | `docs/resumen-fase-7` | No | `CONTEXTO.md`, `docs/ESTADO.md`, marcas de §11 | No |

### Orden de ejecución y carriles

| Carril | Orden | Cuándo empieza |
|---|---|---|
| **E** (base) | 7.1 | Ya, sin otro chat usando la base local |
| **F** (programs) | 7.2 → 7.3 | El 7.2, ya. El 7.3, con el 7.1 y el 7.2 en `main` |
| **G** (insights) | 7.4 → 7.5 | Con el 7.1 y el 7.2 en `main`. El 7.5, sin otro PR usando la base local |
| **H** (progress) | 7.6 | Con el 7.1 y el 7.2 en `main` |
| — | 7.7 | Con todos fusionados |

- **Primera tanda, en paralelo:** 7.1 (carril E) y 7.2 (carril F). No comparten archivos: el 7.2 solo toca `src/modules/programs/model/` y `src/modules/programs/index.ts`.
- **Segunda tanda, en paralelo:** 7.3, 7.4 y 7.6 (y luego el 7.5). Cada uno vive en su módulo (`programs`, `insights`, `progress`) con sus propios `i18n/`. Solo el 7.5 usa la base local (e2e) y solo el 7.5 toca `src/modules/index.ts` (que el 7.1 ya habrá fusionado).
- Si un PR de la segunda tanda necesita una exportación nueva de otro módulo, **no la añade él**: la pide (o la añade el PR de ese carril). El 7.4 y el 7.5 no tocan `progress`, `workouts` ni `programs`.

### Lo que dan por hecho todos los bloques

- Como en §10: cabecera de §0, archivo `docs/cambios/7.x-<nombre>.md` con decisiones `D-7.x-<n>`, `gh pr list` y `git worktree list` antes de empezar, criterios comprobados con tests, textos en `en` y `es`, botones y enlaces de 44 px, 4 estados, datos inventados, sin librerías nuevas, producción nunca.
- **Todo se calcula en `model/`** (lógica pura, Vitest), con lo que el coach ya lee con su sesión. Ni tablas, ni columnas, ni políticas, ni funciones nuevas (D-fase7-5): si un PR cree que las necesita, para y lo dice en su PR.
- **Consentimiento de salud (D-126, D-fase7-11):** el peso solo llega por `useClientHealthData` y se respeta `hasConsent`. El radar no usa peso, medidas ni notas.
- **Con el flag `insights` apagado** no se monta la pestaña "Resumen" y los avisos son los de siempre (D-fase7-4). En los tests, el flag se simula apagado y encendido.
- Los e2e usan un negocio propio (`createTestBusiness`), nunca Iron Lab.
- `git push` y `npm run check`, desde PowerShell.

---

### PR 7.1 — Flag `insights`, módulo vacío y dependencias

```
TAREA: crear el flag y el esqueleto del módulo insights, y permitir sus
dependencias.
RAMA: feat/insights-base
DECISIONES: D-fase7-3, D-fase7-4, D-fase7-5 y D-fase7-14.
ZONAS PROTEGIDAS (esta tarea las pide expresamente): supabase/migrations/
(solo la fila del flag), docs/ARQUITECTURA.md §6 y eslint.boundaries.js.
EMPIEZA: ya, sin otro chat usando la base local. En paralelo con el 7.2.

INCLUYE:
1. Migración nueva: insert into public.features (key, kind, description)
   values ('insights', 'kill_switch', 'Copiloto del coach: resumen del
   cliente y radar de abandono (Fase 7).'). Sin tablas, columnas,
   políticas ni funciones. npm run db:types (no debería cambiar nada).
2. supabase/README.md: la migración en la lista.
3. src/modules/insights/ copiado de _template: manifest (clave
   'insights', sin rutas, sin menú, sin pestañas ni tarjetas todavía),
   index.ts, i18n en/es con el nombre del módulo, README.md corto.
   Registrado en src/modules/index.ts, el PRIMERO de productModules
   (así su pestaña será la primera de la ficha, D-fase7-10).
4. ARQUITECTURA §6 y eslint.boundaries.js: insights → programs,
   workouts, progress, exercises; progress → programs. Remite a
   D-fase7-14.

NO INCLUYE: lógica, pantallas ni textos del resumen.

CRITERIOS DE ACEPTACIÓN:
1. pgTAP en verde, incluido 03_feature_flags (el catálogo cuenta la fila).
2. Test: el registro de módulos tiene 'insights' el primero y su clave
   está en el catálogo de flags (modules.test.ts).
3. Test de fronteras (scripts/eslint-boundaries.test.mjs): insights
   puede importar el index de programs y progress; programs no puede
   importar de insights.
4. Con el flag apagado para un negocio, la app sigue igual.
```

### PR 7.2 — Objetivo semanal, cumplimiento y huecos

```
TAREA: la lógica pura que comparten el resumen, el radar y la racha.
RAMA: feat/objetivo-semanal
DECISIONES: D-130, D-125, D-fase7-6, D-fase7-7 y D-fase7-8.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: ya. En paralelo con el 7.1.

INCLUYE (src/modules/programs/model/training-target.ts y su test):
1. weeklyTarget(program, mondayIso): entrenos que pide la rutina esa
   semana ISO = round(trainingDaysCount × 7 ÷ cycleDays) del bloque en
   curso el lunes, entre 1 y 7; null si no hay rutina en curso o el
   bloque no tiene trainingDaysCount. Usa las funciones de calendario
   que ya existen (scheduleBlocks, calendarPosition, listPosition):
   no las duplica.
2. compliance(workoutDates, program, today, weeks): las N últimas
   semanas completas con objetivo; por semana, días distintos con
   entreno sin pasar del objetivo; devuelve { done, target, percent,
   weeks } o null si no hay semanas con objetivo.
3. trainingGaps(workoutDates, today): huecos en días entre días de
   entreno distintos, incluido el de hoy desde el último.
4. Exportar las tres (y sus tipos) en src/modules/programs/index.ts.

NO INCLUYE: pantallas, avisos ni cambios en la racha.

CRITERIOS DE ACEPTACIÓN (Vitest):
1. Semanal de 4 días → 4; ciclo de 8 días con 5 de entreno → 4; ciclo
   de 3 días con 1 → 2.
2. Una semana antes del inicio o después del final sin repetirse no
   cuenta; un bloque sin trainingDaysCount tampoco.
3. Seis entrenos en una semana con objetivo 4 cuentan 4; dos entrenos
   el mismo día cuentan 1; la semana en curso no cuenta.
4. Un día "Faltado" no suma.
5. Fechas en hora local como el resto del calendario (sin desfase en
   América, como daysAgo de useWorkoutAlerts).
```

### PR 7.3 — Radar: avisos nuevos y consulta de 12 semanas

```
TAREA: ampliar los avisos de D-128 con "cumple poco su rutina" y
"entrena cada vez más espaciado", y acotar la consulta.
RAMA: feat/radar-abandono
DECISIONES: D-128, D-fase7-4, D-fase7-8 y D-fase7-9.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: con el 7.1 y el 7.2 en main. En paralelo con 7.4, 7.5 y 7.6.

INCLUYE (src/modules/programs/):
1. model/coach-alerts.ts: tipos lowCompliance { percent } y
   growingGaps { recentDays, previousDays }, con los umbrales como
   constantes con nombre; nuevo orden de urgencia (D-fase7-8); un
   aviso por cliente como mucho. Si el flag está apagado, no se
   calculan.
2. api/useWorkoutAlerts.ts: solo entrenos cerrados de las últimas 12
   semanas; devuelve por cliente sus fechas de entreno además de lo
   de hoy. Quien no ha entrenado en 12 semanas pero sí antes sale con
   el texto "más de 12 semanas" (D-fase7-9). El nombre de reserva
   'ejercicio' pasa a un texto traducido.
3. coach/CoachAlertsCard.tsx: useFeature('insights'); textos nuevos
   programs.home.lowCompliance, growingGaps y notTrainedLong, con
   plurales.

NO INCLUYE: notificaciones ni emails (P-07); el resumen.

CRITERIOS DE ACEPTACIÓN (Vitest):
1. 4 por semana y 3 entrenos en las 2 últimas semanas → lowCompliance
   (3 de 8); con 4 → nada.
2. Huecos 2, 3, 2, 3, 6, 7 y hoy 6 → growingGaps; con 5 entrenos en
   12 semanas → nada.
3. Un cliente sin entrenar 8 días da notTrained, no los nuevos.
4. Con el flag apagado, los mismos avisos que antes del PR (los tests
   que ya había pasan sin cambiar sus datos).
5. La consulta lleva el filtro de fecha (test del api con Supabase
   simulado).
```

### PR 7.4 — Resumen del cliente: lógica

```
TAREA: calcular en código puro todo lo que enseña la pestaña "Resumen".
RAMA: feat/resumen-modelo
DECISIONES: D-127, D-129, D-130, D-fase7-6, D-fase7-7, D-fase7-10 y
D-fase7-11.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: con el 7.1 y el 7.2 en main. En paralelo con 7.3 y 7.6.

INCLUYE (src/modules/insights/model/client-summary.ts y su test):
1. buildClientSummary({ workouts, program, health, today }):
   cumplimiento (compliance de programs) y semana en curso; último
   entreno y días desde él; media de días entre entrenos en las 4
   últimas semanas y en las 4 anteriores; racha con weeklyTarget;
   hasta 5 récords de las últimas 4 semanas (detectWorkoutRecords de
   workouts), del más nuevo al más viejo; peso: último y cambio en 4
   semanas, o { hasConsent: false }; las 5 notas más recientes (de
   entreno y del día) con fecha, id del entreno y ejercicio.
2. Pesos siempre en kg en el modelo; la conversión, en la pantalla.

NO INCLUYE: pantallas, consultas ni textos. No toca progress, workouts
ni programs: si falta una exportación, para y lo dice.

CRITERIOS DE ACEPTACIÓN (Vitest):
1. Sin entrenos: cada pieza vacía, sin errores ni NaN.
2. Sin consentimiento: ningún dato de peso en la salida.
3. Los calentamientos y las series sin hacer no dan récord.
4. En peso corporal, los récords siguen D-127/D-129 (sin RM estimado
   del total).
5. Un entreno sin cerrar no cuenta para cumplimiento ni frecuencia.
```

### PR 7.5 — Resumen del cliente: pestaña

```
TAREA: la pestaña "Resumen", la primera de la ficha del cliente.
RAMA: feat/resumen-pestana
DECISIONES: D-083, D-126, D-fase7-4, D-fase7-10, D-fase7-11 y
D-fase7-12.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: con el 7.4 en main y sin otro PR usando la base local.

INCLUYE (src/modules/insights/):
1. manifest.ts: clientProfileTabs con key 'summary' y
   insights.clientTab.label.
2. api/: hooks que juntan useClientProgress (progress),
   useClientHealthData (workouts) y el programa del cliente
   (programs), cada uno con sus estados.
3. coach/ClientSummaryTab.tsx y una pieza por sección (h2 cada una):
   cumplimiento, último entreno y frecuencia, racha, récords, peso y
   notas. 4 estados por pieza; si una falla, las demás se ven. Pesos
   en kg o lb según el coach. Cada nota enlaza a
   ?tab=workouts&workout=<id>. Sin consentimiento, el mismo aviso que
   ClientHealthSummary. Un cliente dado de baja ve su resumen sin
   acciones.
4. i18n en/es (insights.*), con plurales.

CRITERIOS DE ACEPTACIÓN:
1. e2e: el coach de un negocio de prueba abre la ficha de un cliente
   con entrenos y ve "Resumen" abierta, con cumplimiento y último
   entreno; sin consentimiento, el aviso y ningún peso.
2. Test: con el flag apagado no hay pestaña "Resumen" y la primera es
   "Rutina".
3. Test: un error en el peso no esconde el cumplimiento.
4. Probado en ancho de móvil y de escritorio; enlaces de 44 px.
```

### PR 7.6 — La racha cuenta con el objetivo de la rutina

```
TAREA: arreglar la racha, que hoy pide siempre 4 entrenos por semana
(D-130 dice: los días de entreno de la rutina).
RAMA: fix/racha-objetivo-rutina
DECISIONES: D-130 y D-fase7-6.
ZONAS PROTEGIDAS: ninguna.
EMPIEZA: con el 7.1 (dependencia progress → programs) y el 7.2 en main.
En paralelo con 7.3, 7.4 y 7.5.

INCLUYE (src/modules/progress/):
1. Calcular el objetivo con weeklyTarget de programs a partir de la
   rutina del cliente y pasarlo a calculateMotivation en StreakCard,
   AchievementsSection y ShareCardsSection.
2. Sin rutina en curso, se mantiene el comportamiento de hoy (4 por
   semana), con un comentario que diga por qué.

CRITERIOS DE ACEPTACIÓN:
1. Test que falla sin el arreglo: con una rutina de 3 días por semana
   y 3 entrenos esa semana, la semana cuenta como completa.
2. Los tests de motivación que ya había pasan sin cambiar sus datos.
3. La tarjeta de racha y la de compartir enseñan la misma racha.
```

### PR 7.7 — Resumen de la Fase 7

```
TAREA: llevar la fase a CONTEXTO.md y docs/ESTADO.md y marcar §11.
RAMA: docs/resumen-fase-7
EMPIEZA: con 7.1 a 7.6 en main.
INCLUYE: lo hecho, el flag insights (kill_switch, encendido) y cómo
apagarlo, la migración a aplicar en staging, y la deuda de
fase-7-diseno.md.
CRITERIOS DE ACEPTACIÓN: CONTEXTO.md por debajo de 80 líneas; npm run
format:check en verde.
```

### Tareas del propietario

Ninguna obligatoria. Al revisar la fase puede cambiar cualquier D-fase7 (umbrales del radar, qué sale en el resumen o el tipo del flag).
