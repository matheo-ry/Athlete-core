# Guía: cobros del coach a sus clientes (modo de prueba)

Para el propietario. Es la tarea **P6-1** (decisiones D-fase6-11 y D-fase6-12 de `docs/cambios/fase-6-diseno.md`). Se hace **después** de `guia-pagos.md` (P5-3).

> **Todo en modo de prueba**, sin dinero de verdad. **Nunca pegues una clave ni un secreto** en el repositorio, un `.env`, un chat o un Pull Request: solo en los **secretos de Supabase** de staging. Esta guía no contiene ningún valor real.
>
> **Hoy no hay nada que conectar:** las funciones son el PR 6.14, bloqueado. Los pasos 1 a 3 se pueden hacer ya; el resto, cuando exista. Los nombres de los menús son los de **Stripe Connect** y pueden haber cambiado: búscalos en el panel.

## Cómo funciona

- Cada coach tiene **su propia cuenta** (cuenta conectada) y cobra en ella con **cobro directo**: él es el vendedor, emite facturas, paga impuestos y atiende devoluciones.
- **Comisión de la plataforma: 0.** No se envía ningún importe de comisión.
- ATHLETE CORE nunca tiene el dinero.

## 1. Antes de empezar

- P5-D5 (proveedor) y P5-3 (cuenta de la plataforma en modo de prueba).
- P6-2: el abogado, antes de usarlo con personas reales.

## 2. Activar Connect (en modo de prueba)

1. **Connect** → **Get started**. Elige que los usuarios son negocios que cobran a sus propios clientes (plataforma o SaaS).
2. Tipo de cuenta: la que dé al coach **su propio panel** y le haga responsable de comisiones, devoluciones y disputas (hoy "Standard" o equivalente).
3. Tipo de cobro: **Direct charges**.

## 3. Marca y alta del coach

**Connect** → **Settings**: nombre `ATHLETE CORE` y colores de la plataforma para la pantalla de alta. La verificación de identidad la hace el proveedor; nosotros no pedimos ni guardamos documentos.

## 4. Productos y precios

No se crean a mano: cada coach define su cuota en la web (6.9) y la función del 6.14 la crea en **su** cuenta.

## 5. Avisos (webhook) de las cuentas conectadas — con el 6.14

1. **Developers** → **Webhooks** → **Add endpoint**, marcando que escucha **cuentas conectadas**.
2. Dirección **distinta** de la de la plataforma: `https://<ref-de-staging>.supabase.co/functions/v1/connect-webhook`.
3. Eventos: `account.updated`, `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
4. Reglas que el 6.14 tiene que cumplir:
   - El negocio se deduce de la **cuenta conectada** del aviso, nunca de sus metadatos (el coach controla su cuenta).
   - Estos avisos **no** llaman nunca a las funciones de suscripción, saldo ni plan de la plataforma.
   - Solo llaman a `private.apply_client_payment_change` (6.8).

## 6. Cómo se traduce cada estado

| En el proveedor | En la app | Qué pasa |
|---|---|---|
| Sin suscripción | `none` | Nada. Nunca se bloquea |
| `active`, `trialing` | `active` | Todo funciona |
| `past_due` (reintentando) | `past_due` | Todo funciona y el cliente ve un aviso |
| `unpaid` | `unpaid` | Se bloquea **solo** si el coach lo activó y el flag está encendido |
| `canceled` | `none` | Sin cuota |

En la cuenta del coach, los reintentos agotados deberían dejar la suscripción como `unpaid`, no cancelarla. Si el coach lo configura de otra forma, no habrá bloqueo: hay que decírselo en la pantalla (6.9) o fijarlo desde el 6.14.

## 7. Secretos (con el 6.14)

En Supabase de staging → **Edge Functions** → **Secrets**:

- `STRIPE_SECRET_KEY`: ya está de la guía de pagos.
- `STRIPE_CONNECT_WEBHOOK_SECRET`: el del endpoint del paso 5. **Distinto** de `STRIPE_WEBHOOK_SECRET`.

Al agente se le dice solo el nombre. La app del móvil nunca enseña importes ni enlaces de pago.

## 8. Qué queda para el 6.14

Alta de la cuenta conectada, creación de la cuota y del pago, `connect-webhook`, guardar la cuenta de cada negocio, y procesar la cola "cancelar en el proveedor" (al dar de baja, salir, purgar o borrar cuentas).

## 9. Si eliges otro proveedor

Tiene que permitir: que cada coach sea el vendedor en su cuenta, cobro sin comisión nuestra y avisos que identifiquen la cuenta. Un vendedor registrado (como Paddle) **no sirve** para esto: vendería él en nombre propio. Confírmalo con el proveedor.
