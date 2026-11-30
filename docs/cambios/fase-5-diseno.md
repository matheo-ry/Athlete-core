# Fase 5 — Diseño (Planes y pagos)

- **Fecha:** 2026-11-30
- **PR:** rama `docs/fase-5-diseno` (solo documentación)

## Qué cambió

Propuesta de diseño de la Fase 5 en `docs/PROMPTS.md` §9: 13 PR de Claude en dos carriles, 4 bloqueados por el propietario y su lista de tareas. La fase deja hechos, sin proveedor de pagos, los precios en céntimos, la suscripción de cada negocio, lo que pasa si no está al día, la pantalla "Plan y facturación" y las pruebas gratuitas del coach (D-ideas-5 y D-ideas-9). Cobrar de verdad espera a las decisiones y cuentas del propietario (lista al final).

## Decisiones

### D-fase5-1 · Todo listo para cobrar, sin cobrar todavía
- **Decisión:** como en D-fase4-4, los agentes no crean cuentas de pago, no usan claves (ni de prueba) y no cobran nada. Se construye todo lo que no depende del proveedor; lo que sí depende (5.15 y 5.16) queda escrito y bloqueado por P5-3. El código no da por hecho un proveedor: toda la base de datos habla de "proveedor" (`provider`, `provider_price_id`) y solo las funciones del 5.15 conocen el concreto.
- **Por qué:** la cuenta del proveedor, los precios y el IVA son decisiones del propietario (P-05). Así la fase avanza sin esperarle y cambiar de proveedor solo toca un PR.

### D-fase5-2 · Dos carriles, como en la Fase 4
- **Decisión:** carril A (base local, `src/app`, textos comunes) y carril B (lógica pura y documentación), en serie dentro de cada uno y a la vez entre ellos. El A empieza cuando la Fase 4 cierre su carril A (4.10); el B, ya.
- **Por qué:** casi todo lo de esta fase toca `supabase/` o `src/app`; dos PR a la vez ahí chocan en las migraciones, en la base local y en los textos (GUIA-GIT §15). La lógica pura (dinero, resumen de la prueba) y los documentos pueden ir aparte.

### D-fase5-3 · Los planes, en la base de datos; los precios reales, en un PR aparte
- **Decisión:** los precios viven en `plan_prices` (catálogo de plataforma, como `plans`), uno por plan, intervalo (mensual o anual) y moneda. El plan de un negocio solo cambia con `private.apply_subscription_change`, que no se puede llamar desde la app: la llamará el aviso del proveedor (5.15) y, mientras tanto, el propietario a mano (ARQUITECTURA §8). Los planes y precios reales los pone el 5.14 cuando el propietario decida (P5-D1 a P5-D4); hasta entonces, el seed lleva precios inventados que lo dicen.
- **Por qué:** cambiar un precio no debe pedir código, y que el plan solo cambie por un camino evita que un coach se suba de plan solo (regla de oro 2).

### D-fase5-4 · Dinero en céntimos
- **Decisión:** importes en `integer` de céntimos con su moneda ISO 4217 en mayúsculas (`EUR`), validados con un check en la base de datos y con Zod en la app. Se muestran con `Intl.NumberFormat` según el idioma; las cuentas (ahorro anual) se hacen en enteros. Nunca `numeric`, `float` ni decimales.
- **Por qué:** lo pide AGENTS.md §4 y evita errores de redondeo.

### D-fase5-5 · La app del móvil no enseña precios ni enlaces de pago
- **Decisión:** en la app instalada (Android e iOS) el coach ve su plan y sus plazas, con "Se gestiona desde la web", sin precios, botones ni enlaces de pago. Precios y cambio de plan, solo en la web. Es lo más seguro mientras el propietario decide P5-D6.
- **Por qué:** las normas de Apple y Google castigan cobrar o mandar a pagar fuera de la tienda desde la app; enseñar solo el estado del plan no tiene ese riesgo.

### D-fase5-6 · Cambiar de plan, apagado con un flag
- **Decisión:** el botón "Cambiar de plan" existe desde el 5.9 pero depende del flag `billing_checkout`, apagado. Lo enciende el 5.15 solo en staging y el propietario en producción (P5-7).
- **Por qué:** la pantalla se prueba ya sin proveedor y se enciende sin otro despliegue.

### D-fase5-7 · Suscripción y avisos del proveedor
- **Decisión:** `tenant_subscriptions` (una por negocio, solo la lee el dueño) guarda plan, intervalo, moneda, estado, fin del periodo y los identificadores del proveedor. Los avisos del proveedor se guardan en `private.billing_events` con su id como clave, y aplicar dos veces el mismo no cambia nada. En `audit_log`, `billing.plan_changed` con el plan anterior y el nuevo, sin importes ni datos de tarjeta.
- **Por qué:** los proveedores repiten avisos; sin idempotencia, un reintento cambia el plan dos veces. Los datos de tarjeta nunca pasan por nosotros.

### D-fase5-8 · Qué pasa si el negocio no está al día
- **Decisión:** con `past_due` (pago pendiente), todo funciona y solo el dueño ve un aviso. Cuando el proveedor agota sus reintentos pasa a `suspended`; al cancelar, a `canceled` al final del periodo pagado. En los dos, `is_member` deja fuera a `client` y `staff`; el dueño sigue entrando (para pagar, descargar sus datos o borrar su cuenta) y la app le lleva a "Plan y facturación". Volver a `active` lo devuelve todo sin perder nada. Los días de gracia los pone la configuración de reintentos del proveedor, no nuestro código.
- **Por qué:** sigue la idea de D-055 (quien no paga no usa la app), protegido en la base de datos (regla de oro 2) y sin castigar a los clientes por un fallo de tarjeta de su coach.

### D-fase5-9 · Lo que ven los clientes de un negocio suspendido o cancelado
- **Decisión:** cierra el bloqueo "Qué ven los miembros de un negocio suspendido o cancelado" de ESTADO. Ven "[Coach] tiene la cuenta en pausa", con la marca de ATHLETE CORE y las salidas de D-055 (otro código, crear su negocio, cerrar sesión). No se les dice que es por un pago. Al intentar unirse con su código, `tenant_inactive`.
- **Por qué:** el motivo es asunto entre el coach y nosotros; el cliente solo necesita saber que no puede entrar y qué puede hacer.

### D-fase5-10 · Por encima del límite no se archiva a nadie
- **Decisión:** si un negocio tiene más clientes activos que su plan (por un cambio a un plan menor o a mano), no se da de baja a nadie solo: no puede añadir ni reactivar clientes hasta bajar del límite, y la app le dice cuántos le sobran. El portal del proveedor se configura para no ofrecer un plan con menos plazas que clientes activos (5.11).
- **Por qué:** dar de baja solo a clientes que están entrenando sería peor que cobrar de menos un mes.

### D-fase5-11 · El código de prueba
- **Decisión:** completa D-ideas-9. El código de prueba es un `tenant_invites` con `trial_days` (7 a 10); un código de prueba activo por negocio, igual que el normal. El cliente en prueba es un `tenant_members` normal con `trial_ends_at`; las cuentas de plazas cuentan solo a los que tienen `trial_ends_at` vacío. Pasar a cliente es vaciar esa columna en la misma fila: los datos siguen. Si no hay plaza, `plan_full` y sigue en prueba.
- **Por qué:** no hace falta otra tabla ni otro rol: todas las políticas, entrenos y pantallas del cliente funcionan igual durante la prueba.

### D-fase5-12 · La prueba caducada y "esta cuenta ya probó"
- **Decisión:** al caducar, `is_member` deja de contar a esa persona: no lee ni escribe nada del negocio. Lo único que puede pedir es `get_trial_summary`, con sus propios datos. "Esta cuenta ya probó con este coach" se guarda en `trial_usages` (tenant_id y user_id), que **no** borran la purga del coach ni el borrado automático; sí el borrado de la cuenta.
- **Por qué:** la app en gris (D-ideas-9) tiene que ser cierta también en la base de datos. Si la purga borrase `trial_usages`, la misma cuenta podría repetir prueba sin fin. Guardar un uuid sin nombre ni email es lo mínimo; se lo preguntamos al abogado (5.10).

### D-fase5-13 · "Cómo contactarme" es una columna
- **Decisión:** `tenants.contact_link`, hasta 200 caracteres, que empiece por `https://`, `tel:` o `mailto:` (check en la base de datos y Zod en la app). No en `settings` (jsonb).
- **Por qué:** lo tiene que leer quien está en una prueba caducada a través de `get_trial_summary`, y una columna con check es más fácil de validar y de probar que una clave dentro de un JSON.

### D-fase5-14 · Borrado automático de las pruebas con `pg_cron`
- **Decisión:** `private.purge_expired_trials()` reutiliza `private.purge_member_data` (4.3a) y la llama una tarea diaria de `pg_cron` a las 03:15 UTC. Deja `member.trial_purged` con el uuid y nada más. Los tests llaman a la función directamente. Si `pg_cron` no está disponible, la migración no falla. Necesita el OK de P5-D9 (borra datos) y de P5-D10 (extensión).
- **Por qué:** D-ideas-5 pide el borrado en la base de datos. `pg_cron` viene con Supabase (local y nube): no hace falta un servidor ni una clave `service_role`.

### D-fase5-15 · Proyecciones prudentes
- **Decisión:** la proyección de la pantalla de cierre usa el progreso semanal observado con un tope del 10 % de mejora al mes, necesita al menos 2 entrenos de ese ejercicio (o 2 pesos corporales) y siempre dice "estimación". Los calentamientos no cuentan (D-ideas-2).
- **Por qué:** en una semana de prueba el progreso de un principiante es enorme; sin tope la proyección sería una promesa falsa (D-ideas-9: "nunca como promesa").

### D-fase5-16 · El chat de fusión necesita el OK escrito en los PR críticos
- **Decisión:** el 5.5 y el 5.12 borran datos (D-148). Solo se lanzan, y el chat de fusión solo fusiona, si el prompt lleva: "Tienes mi OK (P5-D9) para fusionar este PR: borra datos de pruebas caducadas solo en local y staging, nunca en producción." El 5.1 (excepción de ARQUITECTURA §8) lleva: "Tienes mi OK (P5-D11) para añadir plan_prices a ARQUITECTURA §8." Sin esas líneas, el chat para.
- **Por qué:** D-148 exige el OK escrito en el prompt; a diferencia de la Fase 4, aquí el propietario todavía no lo ha dado.

### D-fase5-17 · Nutrición e IA: fuera de la Fase 5
- **Decisión:** la Fase 5 no construye nutrición ni IA. Por D-ideas-1, la nutrición llega cuando el entreno funcione bien con los pilotos; se diseña como fase propia con lo que digan los pilotos. De la Fase 5 solo sale lo que la adelanta sin código de más: quien está en prueba se reconoce por `trial_ends_at` (lo que necesitarán los topes de D-ideas-8); los borradores legales del 5.10 llevan la parte de la IA (Google como encargado, consentimiento ampliado de D-126, D-ideas-19) para que el abogado la revise a la vez; y la tarea P5-6 (clave de pago de Gemini y sus condiciones).
- **Por qué:** los topes de IA se fijan "al construir la nutrición" (D-ideas-8) y lo que se haga antes sería código sin usar. La revisión del abogado y la cuenta de Google tardan días o semanas, así que conviene adelantarlas.

## Decisiones del propietario

Cada una con la recomendación de Claude. Hasta que estén, los PR que dependen de ellas no se lanzan (§9, "Bloqueados").

| Nº | Qué decidir | Recomendación de Claude | Bloquea |
|---|---|---|---|
| **P5-D1** | **Tramos de los planes de coach** (número de clientes; hasta 500, D-ideas-15). | 4 o 5 tramos, el primero gratis (P5-D3). Por ejemplo: 3, 15, 40, 100 y 500 clientes. Mejor fijarlos después de P5-1, con lo que digan los pilotos. | 5.14 |
| **P5-D2** | **Precio de cada tramo** y si hay pago anual. | Precios redondos en EUR por tramo. El anual a precio de 10 meses, como ya da por hecho D-ideas-18. Todas las funciones en todos los planes (D-ideas-13). | 5.14, 5.15 |
| **P5-D3** | **¿Plan gratis o prueba de la propia cuenta del coach?** | Mantener el plan `free` de D-017 (3 clientes, sin tarjeta y sin fecha de fin) en lugar de una prueba de 14 días: no necesita otro borrado automático y deja probar con clientes de verdad. | 5.14 |
| **P5-D4** | **Monedas e IVA:** en qué monedas se cobra y si los precios se enseñan con o sin IVA. | Empezar solo en EUR (España para validar); USD y GBP cuando se venda fuera (la base de datos ya lo admite). Precios sin IVA, que se suma al pagar según el país (es venta a profesionales), con cálculo automático del proveedor. Confirmarlo con el asesor (P5-2). | 5.14, 5.15 |
| **P5-D5** | **Proveedor de pagos** (cierra P-05 en la suscripción). | **Stripe** (Billing, cálculo automático de impuestos y portal del cliente): comisión baja, ya lo dan por hecho D-ideas-18 (saldo a favor del gimnasio) y servirá para los cobros del coach (Connect). Alternativa si no quieres gestionar el IVA de cada país: un vendedor registrado como Paddle, que lo hace por ti a cambio de más comisión (en torno al 5 %). Decidirlo con el asesor. | 5.11 (opción de la guía), 5.15 |
| **P5-D6** | **Dónde se contrata.** | Solo en la web, nunca dentro de la app del móvil (D-fase5-5): sin comisión de las tiendas y sin riesgo con sus normas. | Confirma D-fase5-5 |
| **P5-D7** | **Datos de un negocio cancelado:** cuánto tiempo se guardan. | 90 días después del fin del periodo, con un aviso por email al dueño a los 60 días, y después se borra el negocio entero. Ponerlo en las condiciones (5.10). Es borrar datos: necesitará tu OK escrito para el 5.17. | 5.17 |
| **P5-D8** | **Cobros del coach a sus clientes** (Stripe Connect). | Pasarlo a la **Fase 6**, con el Modo Alumni (D-134), que también los necesita: es otro alta, verificación de identidad de cada coach y bloquear al cliente que no paga, y no hace falta para cobrar la suscripción. | — |
| **P5-D9** | **OK escrito para el borrado automático de las pruebas** (5.5 y 5.12). | Darlo, con la línea de D-fase5-16. Ya decidiste el borrado en D-ideas-5; D-148 solo pide que el OK esté escrito. | 5.5, 5.12 |
| **P5-D10** | **Extensión `pg_cron`** de Supabase para el borrado diario. | Darlo: viene con Supabase, no es una librería del código y no tiene coste. | 5.5 |
| **P5-D11** | **`plan_prices` como excepción en ARQUITECTURA §8** (tabla de plataforma sin `tenant_id`, como `plans`). | Darlo, con la línea de D-fase5-16: es un catálogo público de precios, sin datos de ningún negocio. | 5.1 |

## Lo que debe saber el siguiente

- El diseño y los prompts están en `docs/PROMPTS.md` §9; se ejecutan en el orden de "Orden de ejecución". El carril B puede empezar ya; el A, con el 4.10 fusionado.
- El 5.1, el 5.5 y el 5.12 necesitan el OK escrito (P5-D11 y P5-D9) en su prompt. Si no está, el carril A sigue con el siguiente que pueda.
- Las tareas P5-x y las decisiones P5-Dx son del propietario; los agentes no las hacen.
- El 5.13 (resumen) actualiza `CONTEXTO.md` y `docs/ESTADO.md` al final (D-153); ningún otro.
- Al recibir las decisiones P5-D1 a P5-D5, un agente escribe el prompt definitivo del 5.14 y del 5.15 en un archivo de `docs/cambios/`.

## Deuda

- Avisar por email antes del borrado de una prueba (5.5) y antes de que acabe (5.8).
- Facturas y portal del proveedor solo en la web (5.16); en la app, nada.
- Plan de gimnasio y su saldo a favor (D-ideas-15, D-ideas-18): después de esta fase, con su propio diseño.
