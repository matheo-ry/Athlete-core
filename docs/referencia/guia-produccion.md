# Guía: poner en marcha producción (solo para el propietario)

> **Solo la haces tú.** Ningún agente crea el proyecto de producción, aplica migraciones allí ni usa sus claves (regla de oro 12). Si un agente te pide una clave de producción, no se la des: dile el **nombre** del secreto y ponlo tú en el panel.

Esta guía no repite los pasos de las otras: los ordena y dice cuándo vale cada una. Hoy **no existe el proyecto de producción de Supabase**: la web de Cloudflare y las vistas previas usan staging, que solo tiene datos inventados (`docs/referencia/guia-cloudflare-pages.md`).

## 0. Antes de tocar nada (todo hecho)

| Condición | Dónde se mira |
|---|---|
| Staging al día y los tests de base de datos en `Result: PASS` | `docs/cambios/staging-al-dia.md` |
| El abogado ha revisado los textos y están pasados a la app (D-060, D-126) | `docs/referencia/paquete-abogado.md` (P4-7, P5-4) |
| Resend decidido: el plan gratuito manda 100 emails al día (P4-11) | `docs/referencia/guia-pilotos.md` §1 |
| Sentry y un monitor de caídas activos (P4-1, P4-10) | `docs/PANEL-PROPIETARIO.md` §2 |
| Decidido si pasas a Supabase Pro: el gratuito no tiene copias recuperables (D-063, P4-4) | `docs/referencia/guia-pilotos.md` §1 |

Si falta algo de esta tabla, **para**: con datos reales de salud no se puede improvisar.

## 1. Crear el proyecto de producción (P4-4)

1. En Supabase, crea un proyecto **nuevo y separado** del de staging, en una región de la UE.
2. Guarda la contraseña de su base de datos en tu gestor de contraseñas. No en un archivo del repositorio.
3. Apunta su **ref** (el identificador de su dirección). Comprueba que **no** es `udlqahiitcjsnldypqal` (ese es staging).

## 2. Aplicar las migraciones (solo tú)

Mismos pasos que `docs/cambios/staging-al-dia.md`, pero enlazando con **el ref de producción**:

1. `npx supabase projects list` y comprueba que ves el proyecto nuevo.
2. `npx supabase link --project-ref <ref-de-produccion>`
3. `npx supabase db push --remote --dry-run`: tienen que salir **todas** las migraciones de `supabase/migrations/` de `main`, y ninguna más.
4. `npx supabase db push --remote --yes`.
5. **Nunca `--include-seed`**: el seed crea usuarios inventados con la contraseña a la vista. En producción no puede existir.
6. `npx supabase test db --remote` tiene que acabar en `Result: PASS` (tests de aislamiento entre negocios).

No se aplica ninguna migración de un PR que siga abierto: solo lo fusionado en `main`. Los PR críticos (5.17, 6.5, 6.6, 6.8) esperan tu OK escrito (P6-3, D-148).

## 3. Autenticación y funciones de pago

- **Auth:** en Supabase → Authentication, pon como **Site URL** la dirección real de la web (`guia-cloudflare-pages.md` §5) y activa Resend como correo (P4-3, P4-11). Entrar con Google y Apple (P4-8) lleva sus propias claves, que van en este panel.
- **Funciones de cobro** (`billing-checkout`, `billing-webhook`, `billing-portal`, `billing-invoices`): están en `supabase/functions/` y los secretos que leen son `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y `APP_URL`. En producción van **solo** con claves de producción de Stripe, y en staging solo con claves de prueba. Nunca se mezclan (`docs/referencia/guia-pagos.md` §8 y §12). Todo lo de cobrar de verdad es P5-7: cuenta real, precios reales y encender `billing_checkout`.
- **Borrado de pruebas:** nace **apagado** en cada base de datos. Encenderlo en producción necesita un OK nuevo tuyo (P6-4).

## 4. La web

En Cloudflare Pages, las variables de **Production** pasan a ser las del proyecto de producción (`VITE_APP_ENV=production`); las de **Preview** siguen en staging (`guia-cloudflare-pages.md` §4 y «Lo que viene después»). Todo lo que empieza por `VITE_` acaba dentro de la web: ahí **no** va ninguna clave secreta.

## 5. Las apps

Android (`guia-google-play.md`) e iOS (`guia-ios.md`) se publican apuntando a producción solo cuando los pasos 1 a 4 están hechos. El identificador de la app no se puede cambiar tras la primera subida a Google Play (P4-9, `fichas-de-tienda.md`).

## 6. Comprobar antes de dar el primer alta

1. Entra con una cuenta **tuya** nueva: crea un negocio, un cliente y un entreno.
2. Con una segunda cuenta de otro negocio, comprueba que no ve nada del primero.
3. Mira que Sentry recibe un error de prueba y que el monitor de caídas ve la web.
4. Solo entonces, sigue `guia-pilotos.md` (opción B).

## Si algo sale mal

No borres ni «arregles» nada a mano en el panel de producción. Para, apunta qué pasó (sin claves ni datos de personas) y díselo a un agente: la estructura de la base de datos solo cambia con migraciones (regla de oro 6).
