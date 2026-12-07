# Guía de pilotos

Cómo dar de alta a **3–5 coaches piloto**, qué probar con ellos la primera semana, qué preguntarles (D-070) y cómo recoger lo que digan. Es la tarea **P4-12** del propietario (`docs/PROMPTS.md` §8). Escrita para alguien que no programa.

## 1. Antes de empezar

Hay dos formas de hacer el piloto. Elige una según lo que ya esté hecho.

| | **A. Demo** | **B. Piloto real** |
|---|---|---|
| Para qué | Enseñar la app y recoger opiniones | Que el coach la use con sus clientes de verdad |
| Datos | Solo inventados | Reales, con datos de salud |
| Dónde | Staging | Producción |
| Hace falta antes | P4-2 (web publicada) y, para el móvil, P4-5 o P4-6 | **Todo lo de A**, más P4-7 (abogado), P4-4 (producción en la UE) y P4-11 (Resend) |

**Cómo se pone en marcha producción (B):** `docs/referencia/guia-produccion.md`, solo para el propietario.

**Por qué no se puede saltar al B:** ningún usuario real entra hasta que el abogado revise los textos legales (D-060, D-126). Mientras, la web y la app apuntan a staging (D-fase4-13), que tiene los datos inventados del seed y la contraseña `password123` a la vista en el repositorio. **Nunca metas datos de una persona real en staging.**

**Comprueba también (B):**

- **Plan de Supabase:** el gratuito no tiene copias de seguridad recuperables (D-063). Con datos reales, decide si pasas a Pro (P4-4).
- **Emails:** Resend gratuito manda 100 al día (D-046, P4-11). Cada alta y cada "entrar con código" gasta uno. Con 5 coaches y 15 clientes cada uno son unos 80 emails solo en las altas: repártelas en varios días o sube de plan.
- **Avisos de errores:** Sentry activo (P4-1), para enterarte de los fallos sin que te los cuenten.
- **Avisos de caídas:** el monitor de P4-10.

## 2. Elegir a los coaches

Lo ideal, según el nicho de D-070:

- Coach de gimnasio, de musculación o fuerza, con **10–15 clientes**, unos presenciales y otros a distancia.
- Hoy usa Excel, notas o WhatsApp para las rutinas.
- Al menos **uno con iPhone** y **uno con Android**, y clientes con los dos.
- Al menos uno que hable inglés, si quieres probar los textos en inglés.
- Que tenga tiempo para hablar contigo 20 minutos a la semana durante 2–4 semanas.

Explícales desde el principio que es una **prueba**: puede haber fallos, y la app puede cambiar.

## 3. Dar de alta a un coach

### En la app y en la web

1. **Instalar la app** (el coach y luego sus clientes):
   - **Android:** añade su cuenta de Google a la lista de probadores de la prueba interna o cerrada de Google Play (`docs/referencia/guia-google-play.md`, PR 4.6). Le llega un enlace para instalarla.
   - **iPhone:** invítalo en TestFlight con su email (`docs/referencia/guia-ios.md`, PR 4.5b). Instala TestFlight y, desde ahí, la app.
   - **Web:** `<web>` (`docs/referencia/guia-cloudflare-pages.md`, PR 4.2). El coach puede crear rutinas desde el ordenador; los entrenos solo se apuntan en el móvil (D-116).
2. **Crear la cuenta:** el coach entra en la app o en la web, pulsa "Crear cuenta", pone nombre, email y contraseña, acepta los términos y escribe el código de 6 dígitos que le llega por email.
3. **Crear su negocio:** pulsa "¿Eres coach? Crea tu negocio", pone el nombre de su negocio y acepta las condiciones para coaches.
4. **Su marca:** en Ajustes, su logo y sus colores. Sus clientes los verán.
5. **Ampliar el plan** (lo haces tú, ver abajo).
6. **Su código:** en Clientes sale el código para invitar (por ejemplo, `IRONLAB1` en el seed). El coach se lo pasa a sus clientes.

### Ampliar el plan del coach

Cada negocio nuevo empieza con el plan gratuito, que admite **3 clientes**. Un piloto de 10–15 clientes necesita más. Los planes reales (migración 33, provisionales y editables) son:

| Plan | Clientes | Al mes (EUR, sin IVA) |
|---|---|---|
| `free` | 3 | — |
| `starter` | 15 | 19 |
| `pro` | 40 | 39 |
| `studio` | 100 | 79 |
| `max` | 500 | 199 |

Todavía no se puede contratar desde la app (el cobro está apagado, flag `billing_checkout`), así que lo cambias tú. **Un cambio de plan pasa siempre por `private.apply_subscription_change`**, no con un `update` suelto a `tenants`: así se actualizan a la vez el plan, la suscripción y el registro de cambios.

1. Supabase → el proyecto (staging en la demo, producción en el piloto real) → **SQL Editor**.
2. Busca el negocio por su nombre y copia su `id`:

   ```sql
   select id, name, plan from public.tenants where name ilike '%nombre del negocio%';
   ```

3. Pon el plan que necesite (para 10–15 clientes, `starter`; para hasta 40, `pro`). Cambia el `id` y el plan; el primer valor (`manual-…`) tiene que ser distinto cada vez:

   ```sql
   select private.apply_subscription_change(
     'manual-' || gen_random_uuid()::text, 'manual',
     'el-id-que-copiaste'::uuid, 'pro', 'active',
     'month', 'EUR', now() + interval '1 month'
   );
   ```

   Tiene que contestar `applied`.

4. En «Plan y facturación» del coach tiene que salir el plan nuevo y sus plazas.

Esto cambia **datos**, no la estructura: no es una migración (AGENTS regla 6). En producción solo lo haces tú (regla 12). Cuando acabe el piloto, decide si lo dejas o lo bajas a `free` con la misma función (`'free'`, `'none'`). Los clientes **en prueba** no gastan plaza (Fase 5).

### Los clientes del coach

1. Instalan la app (Android o TestFlight, como arriba).
2. "Crear cuenta" → escriben el código del coach.
3. Aceptan (o no) el permiso de datos de salud (D-126). Sin él entrenan igual, pero sin peso, medidas ni notas.

Si un cliente ve "Tu coach no tiene plazas libres ahora mismo", el plan se ha llenado (el gratuito admite 3): amplíalo.

## 4. La primera semana

Un objetivo por día. Pide al coach que te avise de lo que no le salga, con una captura si puede (ver §6 sobre capturas).

| Día | El coach | Sus clientes | Lo que miras tú |
|---|---|---|---|
| 1 | Crea su cuenta, su negocio y su marca. Revisa la biblioteca de ejercicios y crea los suyos | — | ¿Se perdió en algún paso? ¿Le faltaron ejercicios? |
| 2 | Pasa al menos una rutina real de su Excel a la app, con bloques si los usa | — | ¿Cuánto tardó? ¿Qué no supo poner? |
| 3 | Invita a 2–3 clientes de confianza y les asigna la rutina | Crean la cuenta con el código y aceptan (o no) el permiso de salud | ¿Les llegó el email? ¿Entendieron el código? |
| 4–5 | Mira los entrenos de sus clientes y las notas | Entrenan con la app: apuntan series, usan el cronómetro, prueban **sin cobertura** (modo avión en el sótano) | ¿Se subió todo al volver la conexión? ¿Algún "Pendiente de subir" atascado? |
| 6 | Cambia la rutina de un cliente a mitad de semana y prueba el día saltado | Uno corrige un entreno ya cerrado | ¿Ven los cambios del coach? |
| 7 | Exporta el Excel de un cliente. Llamada de 20 minutos contigo (§5) | Rellenan peso o medidas, si dieron el permiso | Revisa Sentry: ¿algún error repetido? |

**Lo que no hay que pedirles todavía:** pagos, entrar con Google o Apple (PR 4.12), enlaces de invitación que abran la app desde un email (PR 4.13), nutrición, chat o fotos.

**Funciones de la Fase 4 que conviene que prueben** (cuando estén fusionadas): dejar a un coach, borrar los datos de un cliente dado de baja, descargar mis datos y borrar la cuenta. En el piloto real, **no** borres cuentas de coaches con clientes de verdad: es irreversible.

## 5. Qué preguntar

### En la primera llamada (antes de enseñar nada)

Las preguntas de **D-070**, tal cual están en `docs/DECISIONES.md`:

1. ¿Cuántos clientes llevas? ¿Cuántos son presenciales y cuántos a distancia?
2. Enséñame la última rutina que mandaste. ¿Dónde la escribiste y cuánto tardaste?
3. ¿Partes de una plantilla o escribes cada rutina desde cero? ¿Qué cambias de un cliente a otro?
4. ¿Cada cuánto cambias la rutina de un cliente, y qué cambias: ejercicios, series o solo las cargas?
5. ¿Qué apuntas en cada ejercicio: repeticiones, RIR o RPE, carga, descanso, tempo, porcentaje del RM? ¿Usas superseries?
6. ¿Cómo te enteras de lo que ha hecho el cliente, y cada cuánto? ¿Qué miras primero?
7. ¿Qué te quita más tiempo? ¿Qué se te escapa?
8. ¿Has probado alguna app? ¿Por qué la dejaste, o por qué sigues con ella?

### Al final de la primera semana

9. ¿Qué te falta para dejar tu Excel mañana? ¿Qué te sobra?
10. ¿Echas de menos importar tu Excel, subir tus vídeos, el chat o las fotos del cliente?
11. ¿Cuánto pagarías al mes? ¿Por cliente o por tramos de clientes (D-017)?

Y estas, del piloto:

12. ¿Qué te costó más al pasar tu rutina a la app?
13. ¿Tus clientes se quejaron de algo? ¿Alguno no consiguió entrar?
14. ¿Usaste la app del móvil o el ordenador para crear rutinas?
15. ¿Se perdió algún entreno o algún dato?
16. Del 0 al 10, ¿recomendarías la app a otro coach? ¿Por qué ese número?

**Cómo preguntar:** pide que te enseñe en vez de que te cuente ("enséñame cómo lo hiciste"). No expliques la app mientras la usa: apunta dónde duda.

## 6. Cómo recoger lo que digan

**Regla principal: nada personal entra en el repositorio** (AGENTS §4). Ni nombres de coaches o clientes, ni emails, ni capturas con datos reales, ni pesos o medidas.

1. **Un documento privado por coach**, fuera del repositorio (por ejemplo, en tu Google Drive). Ahí van su nombre, sus respuestas y sus capturas. Llámalo con una letra: "Coach A", "Coach B"…
2. **Cada problema, en una línea** de ese documento:

   | Fecha | Coach | Perfil (coach o cliente) | Dispositivo | Qué pasó | Qué esperaba | Gravedad |
   |---|---|---|---|---|---|---|
   | 2026-12-03 | A | Cliente | Android | Al volver la cobertura, un entreno siguió "Pendiente de subir" | Que se subiera solo | Alta |

   **Gravedad:** *Alta* = se pierde un dato o no se puede entrenar; *Media* = molesta pero hay otra forma; *Baja* = un texto o un detalle visual.

3. **Errores técnicos:** mira Sentry el mismo día. Si un error coincide con lo que contó el coach, apunta su enlace de Sentry en la línea (Sentry no guarda quién es, D-fase4-12).
4. **Al cerrar cada semana**, pide a un agente un PR de documentación con un resumen **anónimo** en `docs/cambios/pilotos-semana-<n>.md`: "Coach A (Android, 12 clientes): …". Solo letras, nunca nombres. De ahí salen los PR de arreglos (P4-13).
5. **Al terminar el piloto** (2–4 semanas): con las respuestas de los 3–5 coaches, revisa D-070 (el nicho, P-02) y D-017 (el precio). Esa revisión es una decisión tuya y queda escrita en `docs/cambios/`.

## 7. Si un coach quiere dejarlo

- **Un cliente** puede dejar a su coach desde "Mis espacios" (D-fase4-7) y borrar su cuenta desde "Cuenta" (D-fase4-9).
- **El coach** da de baja a sus clientes, puede borrar los datos de los dados de baja (D-fase4-8) y, sin clientes activos, borrar su cuenta y su negocio.
- Si alguien te pide por email que borres sus datos, mándale a `<web>/legal/delete-account` (PR 4.8). No borres nada a mano en la base de datos.
