# Guía: montar el proveedor de pagos (modo de prueba)

Para el propietario. Paso a paso, sin programar. Es la tarea **P5-3** de `docs/PROMPTS.md` §9 (decisiones D-fase5-1, D-fase5-3, D-fase5-5, D-fase5-8 y D-fase5-10; el detalle, en `docs/cambios/5.11-guia-pagos.md`).

> **Todo en modo de prueba.** En modo de prueba no se cobra dinero de verdad y nadie puede pagarte. Pasar a cobrar de verdad es otra tarea (P5-7), después de que el abogado revise los textos (P5-4) y de que el cobro funcione en staging (PR 5.15).
>
> **Nunca pegues una clave en un archivo del repositorio, en un `.env` de la app, en un chat ni en un Pull Request.** Las claves solo van en los **secretos de Supabase** (paso 8). A un agente le dices el **nombre** del secreto, nunca su valor. Esta guía no contiene ninguna clave ni valor real.

**Proveedor:** la guía sigue la recomendación de **P5-D5: Stripe** (Billing, impuestos automáticos y portal del cliente). Si eliges otro, lee antes el [apartado 11](#11-si-eliges-otro-proveedor). Los nombres de los menús de Stripe cambian a veces: si no encuentras uno, búscalo con el buscador de arriba del panel.

Al terminar tendrás:

- Una cuenta de Stripe en **modo de prueba**, con impuestos automáticos.
- Un **producto por plan** de pago y un **precio por intervalo y moneda**, igual que la tabla `plan_prices`.
- El **portal del cliente** configurado para cancelar al final del periodo.
- Un **webhook** que avisa a la base de datos de staging de cada pago, cambio o cancelación.
- Dos **secretos** guardados en Supabase de staging.

---

## 1. Antes de empezar: lo que tienes que haber decidido

| Decisión                    | Qué necesita esta guía                                                | Si no está                                                   |
| --------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| **P5-D1** Tramos            | Cuántos planes de pago hay y cuántos clientes tiene cada uno          | Decidido por delegación: `starter` 15, `pro` 40, `studio` 100 y `max` 500 clientes (`free` 3, sin Stripe) |
| **P5-D2** Precios           | El precio de cada plan, mensual y anual                               | Decidido por delegación (provisional): 19, 39, 79 y 199 € al mes; el anual, 10 meses |
| **P5-D4** Monedas e IVA     | En qué monedas cobras y si el precio lleva el IVA dentro              | Empieza solo en EUR y **sin IVA dentro** (recomendado)       |
| **P5-D5** Proveedor         | Stripe u otro                                                         | Esta guía es para Stripe                                     |
| **P5-2** Asesor fiscal      | Dónde estás dado de alta en el IVA (OSS) y quién emite las facturas   | Puedes hacer los pasos 2 a 9 y dejar el 4 a medias           |

## 2. Crear la cuenta (10 minutos)

1. Entra en `https://dashboard.stripe.com/register` y crea la cuenta con el email del negocio. Confirma el email.
2. Activa la verificación en dos pasos: icono de tu perfil → **Profile** → **Two-step authentication**.
3. **No actives la cuenta para cobrar** (no metas todavía tu cuenta bancaria ni tus datos fiscales para pagos reales). Eso es P5-7.
4. Arriba del panel, comprueba que estás en **modo de prueba** (un interruptor "Test mode" o un entorno de pruebas llamado "Sandbox"). **Todos los pasos siguientes se hacen ahí.** Si ves datos en naranja o la palabra "Test", vas bien.

## 3. Datos del negocio

**Settings** → **Business** → **Public details**: nombre que verán los coaches en el pago y en las facturas (`ATHLETE CORE`), email de soporte y web. Sin logo propio de ningún coach: el cobro es de ATHLETE CORE al coach.

## 4. Impuestos automáticos (Stripe Tax)

1. **Settings** → **Tax** → activa **Stripe Tax** (en modo de prueba no cuesta nada).
2. **Origin address:** la dirección fiscal del negocio **[dato del propietario]**.
3. **Default tax behavior:** **Exclusive** (el IVA se suma al precio al pagar). Es la recomendación de P5-D4 y lo que guarda la base de datos por defecto (`plan_prices.tax_behavior = 'exclusive'`). Si decides precios con IVA dentro, elige **Inclusive** y díselo al agente del 5.14.
4. **Registrations:** añade los países donde estás dado de alta para cobrar IVA **[según P5-2: España y, si te das de alta en OSS, la UE]**.
5. **Product tax code:** "Software as a service (SaaS) - business use".
6. En **Settings** → **Billing** → **Customer information**: activa pedir el **número de IVA** (Tax ID) al pagar. Así un coach con NIF intracomunitario no paga IVA de otro país (inversión del sujeto pasivo). Confírmalo con el asesor (P5-2).

> **Lo que hace el panel y lo que hace el código.** Estos ajustes dejan Stripe Tax listo, pero en un pago creado por código (una sesión de **Checkout**, como la que abre la función `billing-checkout` del 5.15) el IVA automático y pedir el número de IVA **se activan en cada sesión**, con `automatic_tax[enabled]` y `tax_id_collection[enabled]`. Eso lo hace el agente del 5.15; tú solo tienes que activar Stripe Tax, la dirección de origen y los registros (pasos 1, 2 y 4). Si al comprobar (paso 10) el pago no suma IVA o no pide el número de IVA, díselo al agente.

## 5. Un producto por plan, un precio por intervalo y moneda

La app guarda los precios en la tabla `plan_prices` (PR 5.1): **una fila por plan, intervalo (mensual o anual) y moneda**, en céntimos. En Stripe tienes que crear **lo mismo**: un producto por plan de pago y, dentro, un precio por cada fila.

1. **Product catalog** → **Add product**.
2. **Name:** el nombre del plan (por ejemplo `ATHLETE CORE Pro`). **Description:** "Hasta N clientes" **[N según P5-D1]**.
3. **Pricing:** **Recurring**, **[precio, P5-D2]**, moneda **EUR**, **Monthly**. **Include tax in price: No** (salvo que P5-D4 diga lo contrario).
4. Pulsa **Add another price** para el anual: **Recurring**, **[precio, P5-D2]**, **Yearly**. La recomendación de P5-D2 es el anual a precio de 10 meses.
5. Guarda. Repite con cada plan de pago (`starter`, `pro`, `studio` y `max`). **El plan gratuito no se crea en Stripe**: no se cobra.
6. Abre cada precio y copia su **identificador** (empieza por `price_`). **No es una clave secreta**: se puede compartir con un agente.

Rellena esta tabla (puedes copiarla en un mensaje para el agente del 5.14 o del 5.15):

| plan (`plans.key`) | billing_interval | currency | amount_cents | Identificador del precio en Stripe (`provider_price_id`) |
| ------------------ | ---------------- | -------- | ------------ | -------------------------------------------------------- |
| `starter`          | `month`          | `EUR`    | 1900 (19 €)   | `price_…`                                              |
| `starter`          | `year`           | `EUR`    | 19000 (190 €) | `price_…`                                              |
| `pro`              | `month`          | `EUR`    | 3900 (39 €)   | `price_…`                                              |
| `pro`              | `year`           | `EUR`    | 39000 (390 €) | `price_…`                                              |
| `studio`           | `month`          | `EUR`    | 7900 (79 €)   | `price_…`                                              |
| `studio`           | `year`           | `EUR`    | 79000 (790 €) | `price_…`                                              |
| `max`              | `month`          | `EUR`    | 19900 (199 €) | `price_…`                                              |
| `max`              | `year`           | `EUR`    | 199000 (1990 €) | `price_…`                                            |

Los planes y precios son los de la migración 33 (`20261206110000_real_plans_and_prices.sql`, PR 5.14): provisionales y editables; si el propietario los cambia, cambian con otra migración y esta tabla también. **Los precios del seed local son inventados** y no se copian a Stripe. Los importes de Stripe y los de `amount_cents` tienen que coincidir: Stripe los enseña en euros y la tabla los guarda en céntimos (un euro son `100`).

> **Cambiar un precio:** en Stripe un precio no se edita, se **archiva** y se crea otro. En la app pasa lo mismo: el agente pone `is_active = false` en la fila vieja y crea una nueva con el identificador nuevo.

## 6. Reintentos de un pago que falla (pago pendiente y suspensión)

Esto decide cuánto tiempo sigue funcionando un negocio que no paga (D-fase5-8). Nuestro código no cuenta días: los pone Stripe.

1. **Settings** → **Billing** → **Subscriptions and emails** (o **Revenue recovery** → **Retries**).
2. **Smart Retries:** actívalo, con **[número de reintentos y plazo, propuesta: 4 reintentos en 2 semanas]**. Mientras tanto el negocio está en **pago pendiente** (`past_due`): todo funciona y el coach ve un aviso.
3. **If all retries for a payment fail:** elige **Mark the subscription as unpaid** (no "Cancel the subscription"). Así el negocio pasa a **suspendido** y no se pierde nada: en cuanto paga, vuelve a funcionar. Cancelar haría perder la suscripción.
4. **Emails:** activa el email al cliente cuando falla un pago y cuando su tarjeta va a caducar.

## 7. Portal del cliente

Es la página de Stripe donde el coach cambia su tarjeta, ve sus facturas y cancela. Lo abre el botón "Gestionar mi suscripción" de la web (PR 5.16). **Nunca desde la app del móvil** (D-fase5-5).

1. **Settings** → **Billing** → **Customer portal**.
2. **Invoices:** mostrar el historial de facturas.
3. **Customer information:** dejar cambiar el email, la dirección de facturación y el número de IVA.
4. **Payment methods:** dejar cambiar la tarjeta.
5. **Cancellations:** activado, con **Cancel at end of billing period** (cancelar al final del periodo ya pagado). Pide el motivo si quieres; es opcional.
6. **Subscriptions → Customers can switch plans: desactivado.** El portal de Stripe no sabe cuántos clientes activos tiene cada coach, así que podría ofrecer bajar a un plan con menos plazas de las que usa (D-fase5-10). Los cambios de plan se hacen desde nuestra página "Plan y facturación" (PR 5.9 y 5.15), que solo ofrece planes con plazas suficientes.
7. **Business information:** enlaces a los términos y a la política de privacidad de la web (`/legal/terms` y `/legal/privacy`) y a las condiciones de suscripción cuando el abogado las apruebe (P5-4).
8. **Default redirect link:** la dirección de "Plan y facturación" en la web de staging **[ruta del 5.9]**.
9. Guarda.

## 8. Claves: solo en los secretos de Supabase de staging

Stripe tiene dos claves en modo de prueba: la **publicable** (`pk_test_…`) y la **secreta** (`sk_test_…`). **La app no necesita ninguna de las dos**: el pago se abre en una página de Stripe creada por la función de Supabase del 5.15. La secreta solo la usa esa función.

1. En Stripe: **Developers** → **API keys** → **Secret key** → **Reveal test key**. Cópiala. Mejor aún: crea una **restricted key** (clave limitada) con permiso solo para Checkout, Customers, Subscriptions, Prices, Billing portal e Invoices; si un agente del 5.15 te dice que falta un permiso, se añade.
2. En el panel de Supabase, proyecto **`athlete-core-staging`** (nunca el de producción) → **Edge Functions** → **Secrets** (o **Project Settings** → **Edge Functions**) → **Add new secret**:
   - **Name:** `STRIPE_SECRET_KEY` · **Value:** la clave que copiaste.
3. Cierra la pestaña de Stripe con la clave. No la guardes en ningún otro sitio.
4. Dile al agente: "He guardado `STRIPE_SECRET_KEY` en los secretos de staging". **Solo el nombre.**

> **Dónde NO va ninguna clave:** ni en `.env.local`, ni en `.env.example`, ni en Cloudflare Pages, ni en GitHub, ni en un mensaje. Todo lo que empieza por `VITE_` acaba dentro de la web y lo puede leer cualquiera (regla de oro 3).

## 9. Webhook hacia la función de Supabase (después del 5.15)

El webhook es el aviso que manda Stripe cuando algo cambia (un pago, una cancelación). Lo recibe la función `billing-webhook` del PR 5.15, que comprueba la firma, lo guarda una sola vez en `private.billing_events` y cambia el plan con `private.apply_subscription_change`. **Hazlo cuando el 5.15 esté en staging**: antes la dirección no existe.

1. En Stripe: **Developers** → **Webhooks** (o **Workbench** → **Webhooks** / **Event destinations**) → **Add endpoint**.
2. **Endpoint URL:** `https://<ref-de-staging>.supabase.co/functions/v1/billing-webhook`. El `<ref-de-staging>` es el identificador del proyecto de staging (está en la dirección del panel de Supabase y en `supabase/README.md`).
3. **Events to send** (solo estos):
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`

   La función solo atiende estos tres (D-5.15-1): cualquier otro evento se contesta 200 y se ignora, así que no hace falta mandarlos.
4. Guarda. Abre el webhook → **Signing secret** → **Reveal**. Cópialo.
5. En Supabase de staging → **Edge Functions** → **Secrets** → **Add new secret**: **Name** `STRIPE_WEBHOOK_SECRET` · **Value** el secreto que copiaste.
6. Dile al agente: "He guardado `STRIPE_WEBHOOK_SECRET`". Solo el nombre.

Los nombres de los secretos del 5.15 son `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y `APP_URL` (la dirección de la web de staging, sin barra final: `supabase secrets set APP_URL=https://…`). Las cuatro funciones están en `supabase/functions/`: `billing-checkout` (abre el pago o cambia el precio de la suscripción), `billing-webhook` (recibe los avisos de Stripe), `billing-portal` (abre «Gestionar mi suscripción») y `billing-invoices` (lista las facturas). Solo `billing-webhook` usa la clave de servicio de Supabase; las otras tres van con la sesión del dueño (D-5.15-7, D-5.16-1). La función solo atiende `customer.subscription.created`, `updated` y `deleted`; los otros eventos de la lista del paso 9 se contestan 200 y se ignoran, así que no hace falta quitarlos.

## 10. Comprobar que todo funciona (con el 5.15 en staging)

Usa siempre las **tarjetas de prueba** que publica Stripe en su documentación (busca "Stripe testing cards"). Nunca una tarjeta de verdad.

1. Entra en la web de staging como un coach de prueba (`coach.iron@example.com`, contraseña `password123`; datos inventados).
2. **Plan y facturación** → **Cambiar de plan** → elige un plan. Se abre la página de pago de Stripe.
3. Paga con la tarjeta de prueba de **pago correcto**. Vuelves a "Plan y facturación" con el plan nuevo y "Al día".
4. En Stripe → **Developers** → **Webhooks** → tu webhook: los eventos salen con **200** (correcto). Si sale otro número, pásale al agente el **nombre del evento** y el número, no su contenido.
5. Repite con la tarjeta de prueba de **pago rechazado**: el plan no cambia.
6. **Cancelación:** desde "Gestionar mi suscripción" cancela. El plan sigue hasta el final del periodo y la app lo dice.
7. **Pago pendiente y suspensión.** Hace falta adelantar el tiempo, y Stripe **no deja meter en un reloj de pruebas** (Test clock) a un cliente que ya existe, como el del pago del paso 3. Hay que empezar por el reloj. Elige una de estas dos formas:
   - **Desde el panel (tú):** **Billing** → **Subscriptions** → **Test clocks** (o "Simulations") → **Create a test clock**. **Dentro del reloj**, crea un cliente con la tarjeta de prueba que **falla en los cobros siguientes** y una suscripción a un precio de prueba, con los **metadatos** que use la función del 5.15 para saber de qué negocio es (propuesta: `tenant_id` = el identificador de un negocio de prueba de staging; el agente del 5.15 te dirá la clave y el valor exactos). Después **avanza el reloj** hasta la siguiente renovación y sigue avanzando por los reintentos.
   - **Con la terminal (el agente del 5.15):** Stripe CLI dispara los eventos de impago (`stripe trigger invoice.payment_failed` y los cambios de la suscripción) contra el webhook de staging. Lo hace el agente en su PR, con los mismos metadatos.

   El negocio de prueba pasa a "Pago pendiente" y, al acabar los reintentos, a "Suspendido": sus clientes no entran y el coach sí. Al pagar con una tarjeta buena, vuelve a "Al día" sin perder nada.
8. **En la app del móvil:** como coach, "Plan y facturación" enseña el plan y las plazas, sin precios, botones ni enlaces de pago (D-fase5-5).
9. **Repetir un aviso:** en el webhook, **Resend** sobre un evento ya recibido. El plan no cambia dos veces (D-fase5-7).

Apunta lo que falle en un mensaje al agente, con los pasos, sin claves ni datos de tarjeta.

## 11. Si eliges otro proveedor

Lo que cambia y lo que no:

| Paso                         | Con otro proveedor                                                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2–3. Cuenta y datos          | Igual: cuenta en **modo de prueba** (sandbox) **[nombre del proveedor, P5-D5]**                                                                          |
| 4. Impuestos                 | Si es un **vendedor registrado** (Merchant of Record, por ejemplo Paddle), **él** cobra y declara el IVA y emite las facturas: este paso casi desaparece, a cambio de más comisión |
| 5. Productos y precios       | Igual: un producto por plan y un precio por intervalo y moneda. Su identificador va en `provider_price_id`                                               |
| 6. Reintentos                | Busca "dunning" o "payment recovery". Que al agotar los reintentos la suscripción **no se cancele** sola, si el proveedor lo permite                       |
| 7. Portal                    | Cancelar al final del periodo y **sin cambiar de plan desde el portal**                                                                                   |
| 8. Claves                    | Igual: solo en los secretos de Supabase de staging, con nombres que diga el agente **[nombres de los secretos, 5.15]**                                    |
| 9. Webhook                   | Misma dirección (`…/functions/v1/billing-webhook`); los nombres de los eventos cambian **[eventos del proveedor, 5.15]**                                    |
| 10. Comprobar                | Igual, con las tarjetas de prueba de ese proveedor                                                                                                        |

La base de datos no cambia: habla de "proveedor" (`provider`, `provider_price_id`) y solo las funciones del 5.15 conocen el concreto (D-fase5-1).

## 12. Qué no hacer

- No actives la cuenta para cobros reales ni metas tu cuenta bancaria: eso es P5-7.
- No crees **Payment Links** para mandar a coaches ni los pongas en la app del móvil (D-fase5-5).
- No uses las claves de prueba en el proyecto de Supabase de **producción**, ni las de producción en staging.
- No borres eventos ni clientes de Stripe para "limpiar": en modo de prueba no molestan, y la base de datos guarda qué eventos ya aplicó.
