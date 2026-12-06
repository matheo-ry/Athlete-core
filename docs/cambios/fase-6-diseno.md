# Fase 6 — Diseño (Crecimiento)

- **Fecha:** 2026-12-06
- **PR:** rama `docs/fase-6-diseno` (solo documentación)

## Qué cambió

Diseño de la Fase 6 en `docs/PROMPTS.md` §10: tarjetas de récords para Stories, pase para un amigo, coaches embajadores, cobros del coach a sus clientes y Modo Alumni. Lo que cobra queda detrás de un flag apagado y probado con datos inventados; lo que necesita una cuenta de pago queda bloqueado.

El propietario delegó el diseño el 2026-12-06 ("avanza todo tú solo; al final de la Fase 6 revisaré también la Fase 5"). Las decisiones marcadas con **[Negocio]** las ha decidido **Claude por delegación; el propietario las revisa al final de la Fase 6** y puede cambiarlas.

## Decisiones

### D-fase6-1 · Qué entra y qué no
- **Decisión:** entran tarjetas de récords, pase para un amigo, embajadores, cobros del coach (P5-D8) y Modo Alumni (D-134). **No entran:** el directorio público (D-053 pide decenas de coaches y no las hay), nutrición e IA (D-fase5-17, D-ideas-1) ni el plan de gimnasio (D-ideas-15, con su propio diseño). Los "retos gratuitos" ya son las pruebas de la Fase 5 (D-ideas-5): no se construyen otra vez y el resumen de la fase los quita de la Fase 6 en ESTADO.
- **Por qué:** manda lo ya decidido.

### D-fase6-2 · Dinero apagado
- **Decisión:** sin cuentas, claves, cobros reales ni librerías de pago (como D-fase5-1). Cada función que toca dinero tiene su flag de tipo `release`, apagado y con fecha de retirada: `coach_referrals`, `client_payments` y `alumni_mode`. El pase para un amigo tiene `friend_pass`, también apagado (D-fase6-8). **El flag se comprueba en la base de datos** (en las funciones y políticas), no solo en la pantalla. Se prueban con datos inventados llamando a las funciones privadas que usará el proveedor.
- **Por qué:** regla de oro 2; así el propietario enciende cada cosa cuando la haya revisado.

### D-fase6-3 · La app instalada no enseña precios ni enlaces de pago
- **Decisión:** D-fase5-5 vale para todo lo de esta fase, también para el cliente. En Android e iOS no sale ningún importe, botón ni enlace de pago, ni "contrátalo en la web".
- **Por qué:** normas de Apple y Google.

### D-fase6-4 · Orden y carriles
- **Decisión:** carril C (sin `supabase/`) empieza ya: tarjetas y documentos. Carril D (base de datos y pantallas) empieza cuando el carril A de la Fase 5 no tenga ningún PR abierto ni pendiente de lanzar en `supabase/`; los PR de la Fase 5 bloqueados por el propietario no le hacen esperar. En serie dentro de cada carril.
- **Por qué:** dos PR a la vez en `supabase/` chocan (GUIA-GIT §15).

### D-fase6-5 · PR críticos
- **Decisión:** 6.8 (cobros a clientes) y 6.10 (Alumni) tocan pagos y cambian quién puede leer qué: son críticos (D-148). Solo se lanzan y fusionan con esta línea en el prompt, escrita por el propietario o con su OK expreso: "Tienes mi OK para el PR 6.x: toca pagos y permisos, solo en local, con el flag apagado." Sin ella, el chat para y el carril sigue con el siguiente que pueda. 6.5 y 6.6 no son críticos, pero llevan revisión de seguridad.
- **Por qué:** una delegación general no es el OK escrito que pide D-148 para cada PR crítico.

### D-fase6-6 · Qué lleva una tarjeta de récords · [Negocio]
- **Decisión:** imagen vertical 1080×1920 (9:16) con logo (o iniciales), nombre y colores del negocio, el ejercicio y el récord (peso máximo o RM estimado, D-129), la fecha y, si el coach lo ha puesto, su @usuario. También tarjeta de racha (4 y 12 semanas, D-130; la idea de "30 días seguidos" no encaja con rachas semanales) y de número de entrenos (10, 25, 50, 100). **Nunca** peso corporal, medidas, notas ni el nombre del cliente. En ejercicios de peso corporal sale solo el lastre y las repeticiones, no el total (D-127), porque el total revela el peso corporal. Gratis y en todos los planes. Respeta el interruptor de motivación del dueño (D-130).
- **Por qué:** la comparte el cliente en público; los datos de salud no pueden salir ni sin querer.

### D-fase6-7 · La imagen se dibuja en el dispositivo
- **Decisión:** con `canvas` del navegador, sin librerías. El modelo calcula qué se pinta (lista de textos y posiciones, probado con Vitest) y una capa fina lo dibuja. Se comparte con `shareOrDownloadFile` (`core/native`): menú del móvil en la app y descarga en la web. No se sube ni se guarda en ningún sitio. Si el logo no se puede cargar, salen las iniciales.
- **Por qué:** ya está instalado lo necesario y no hay nada nuevo que proteger.

### D-fase6-8 · Pase para un amigo · [Negocio]
- **Decisión:** el cliente activo (no en prueba) crea un pase de **7 días** y lo comparte. Reutiliza la prueba de la Fase 5: quien entra es un miembro con `trial_ends_at`, no gasta plaza y vale "una prueba por cuenta y coach" (D-ideas-9). Cada cliente: un pase activo a la vez, de **un solo uso**, y como mucho uno usado cada 30 días. **El coach lo enciende** en Ajustes (apagado por defecto) y ve quién invitó a quién. Sin descuentos automáticos ni "entrenar juntos sincronizados".
- **Condición:** el flag `friend_pass` no se enciende con personas reales hasta que exista el borrado automático (5.5).
- **Por qué:** el coach decide quién entra en su negocio; y un pase crea pruebas, que sin el 5.5 no se borran nunca. Los descuentos dependen de los cobros del coach, que no están encendidos.

### D-fase6-9 · Saldo a favor: un solo libro
- **Decisión:** las recompensas (embajadores, parte del coach en Alumni y, después, el gimnasio de D-ideas-18) son **saldo a favor en céntimos que se descuenta de las facturas, nunca dinero en efectivo**. Un libro de apuntes (`private.credit_entries`) con importe, moneda, motivo, negocio e id del evento que lo creó (único: repetir un aviso no suma dos veces). Un reembolso crea un apunte negativo. El dueño solo lee su saldo y sus apuntes por una función.
- **Por qué:** misma mecánica para los tres, y sin facturas de comisión (D-ideas-18).

### D-fase6-10 · Coaches embajadores · [Negocio]
- **Decisión:** cada negocio de pago tiene un código para invitar a otros coaches. El que invita gana el **20 % de cada cobro del invitado durante sus 12 primeros meses** (en pago anual, el 20 % de ese pago, una vez), como saldo a favor. Solo cuentan coaches que no tuvieran ya negocio; nadie se invita a sí mismo; el código se aplica en los 30 días siguientes a crear el negocio y antes del primer pago. El saldo solo sirve mientras el que invita siga de pago. El que invita ve **cuántos** entraron y su saldo, nunca quiénes son ni sus datos.
- **Por qué:** la idea original (20 % para siempre, 5 invitados = gratis de por vida) compromete el ingreso sin fecha de fin sin saber aún los precios (P5-D2). Es más fácil subirlo después que quitarlo.

### D-fase6-11 · Cobros del coach a sus clientes · [Negocio]
- **Decisión:** el coach cobra **en su propia cuenta del proveedor** (cuenta conectada con cobro directo): él es el vendedor, pone los precios, emite sus facturas, responde de impuestos y devoluciones. La plataforma **no se queda comisión** y nunca tiene el dinero. Solo cuota mensual; sin bonos ni extras. Se define y se paga solo en la web.
- **Por qué:** es lo que dice la idea (0 % extra) y lo que menos obligaciones nos crea. Se cierra con el abogado (6.3).

### D-fase6-12 · Cliente que no paga · [Negocio]
- **Decisión:** el estado del pago de cada cliente es `none`, `active`, `past_due` o `unpaid`. Con `past_due` todo funciona y ve un aviso (sin enlace en la app). El bloqueo automático lo **enciende cada coach** (apagado por defecto); con él, un `unpaid` deja de tener acceso como en una baja (D-055), sin borrar nada, y vuelve solo al pagar. Quien no tiene cuota definida nunca se bloquea. Si el flag `client_payments` se apaga, nadie queda bloqueado.
- **Por qué:** muchos coaches cobran fuera de la app; bloquear por defecto echaría a clientes que sí pagan.

### D-fase6-13 · Modo Alumni · [Negocio]
- **Decisión:** al dar de baja, el coach puede **ofrecer** el Modo Alumni; la baja normal sigue siendo lo de siempre (cambia D-055 solo en ese caso). El cliente lo acepta o no. Como alumni entrena por libre con su última rutina (solo lectura) y conserva historial, progreso y cronómetro; no gasta plaza. **El coach no ve nada de lo que registre desde ese momento** (lo anterior sí, como en una baja) ni puede tocar su rutina. Puede "volver a contratar": con plaza libre vuelve a ser cliente, con todos sus datos. Los datos siguen en el negocio del coach; si el negocio está suspendido o cancelado, el alumni tampoco entra.
- **Por qué:** quien deja de ser cliente no ha consentido que su antiguo coach siga viendo sus datos de salud (D-126).

### D-fase6-14 · Precio y reparto del Modo Alumni · [Negocio]
- **Decisión:** lo paga el alumni a la plataforma, solo en la web, mensual. El coach recibe el **20 %** de cada cobro como saldo a favor (D-fase6-9). El importe es del propietario (P6-D1); en el seed, un precio inventado. La idea apuntaba 7,99 €/mes.
- **Por qué:** sigue la idea (20 %) y no fija un precio sin datos.

### D-fase6-15 · Alumni y las tiendas
- **Decisión:** el acceso Alumni se construye apagado y **la compra no se construye** hasta tener la respuesta del abogado y la lectura de las normas vigentes de Apple y Google (6.3, P6-2). Riesgo principal: es una suscripción digital que paga un consumidor y que se usa en la app; las tiendas pueden exigir su sistema de pago en la app aunque no enseñemos precios. Si lo exigen, se decide entonces: pago de la tienda, solo Android, o no hacer Alumni.
- **Por qué:** D-134 pide comprobarlo antes; arriesgar el rechazo de toda la app no compensa.

## Decisiones y tareas del propietario

| Nº | Qué | Recomendación de Claude | Bloquea |
|---|---|---|---|
| **P6-1** | Cuenta del proveedor con cobros a terceros (p. ej. Stripe Connect), en modo de prueba, con la guía del 6.4. Depende de P5-D5 y P5-3. | Hacerla después de P5-3. | 6.14 |
| **P6-2** | Abogado: textos y preguntas del 6.3 (cobros del coach, Alumni, embajadores, pase). | Junto con P5-4. | 6.14, 6.15, encender cualquier flag |
| **P6-3** | OK escrito de D-fase6-5 para el 6.8 y el 6.10. | Darlo: quedan apagados y solo en local. | 6.8, 6.10 (y 6.9, 6.11) |
| **P6-D1** | Precio del Modo Alumni. | Decidir con pilotos; la idea decía 7,99 €/mes. | 6.15 |
| **P6-D2** | Revisar las decisiones **[Negocio]** (D-fase6-6, 8, 10 a 14). | Al cerrar la fase. | Encender los flags |

## Lo que debe saber el siguiente

- Los bloques y el orden están en `docs/PROMPTS.md` §10. El carril C puede empezar ya.
- El pase y Alumni crean accesos nuevos: cada PR de base de datos lleva tests de que otro negocio, y la persona sin el flag, no entran.
- El resumen de la fase (6.13) actualiza `CONTEXTO.md` y `docs/ESTADO.md`.

## Deuda

- Descuentos por traer un amigo, bonos y extras del coach: sin diseñar.
- Directorio público: cuando haya decenas de coaches (D-053).
