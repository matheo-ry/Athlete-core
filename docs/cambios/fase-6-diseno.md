# Fase 6 — Diseño (Crecimiento)

- **Fecha:** 2026-12-06
- **PR:** rama `docs/fase-6-diseno` (solo documentación)

## Qué cambió

Diseño de la Fase 6 en `docs/PROMPTS.md` §10: tarjetas de récords para Stories, pase para un amigo, coaches embajadores, y cobros del coach a sus clientes. El Modo Alumni queda diseñado a medias y **bloqueado** (D-fase6-13). Lo que cobra queda detrás de un flag apagado y probado con datos inventados; lo que necesita una cuenta de pago queda bloqueado.

El propietario delegó el diseño el 2026-12-06 ("avanza todo tú solo; al final de la Fase 6 revisaré también la Fase 5"). Las decisiones marcadas con **[Negocio]** las ha decidido **Claude por delegación; el propietario las revisa al final de la Fase 6** y puede cambiarlas.

Corregido tras la revisión del PR 148 (dos revisores): D-fase6-4, 5, 6, 8, 9, 10, 12, 13 y 16 a 18.

## Decisiones

### D-fase6-1 · Qué entra y qué no
- **Decisión:** entran tarjetas de récords, pase para un amigo, embajadores y cobros del coach (P5-D8). El Modo Alumni (D-134) no se construye en esta tanda (D-fase6-13). **No entran:** el directorio público (D-053 pide decenas de coaches y no las hay), nutrición e IA (D-fase5-17, D-ideas-1) ni el plan de gimnasio (D-ideas-15, con su propio diseño). Los "retos gratuitos" ya son las pruebas de la Fase 5 (D-ideas-5): no se construyen otra vez y el resumen de la fase los quita de la Fase 6 en ESTADO.
- **Por qué:** manda lo ya decidido.

### D-fase6-2 · Dinero apagado
- **Decisión:** sin cuentas, claves, cobros reales ni librerías de pago (como D-fase5-1). Cada función que toca dinero tiene su flag de tipo `release`, apagado y con fecha de retirada: `coach_referrals` y `client_payments`. El pase para un amigo tiene `friend_pass`, también apagado (D-fase6-8). **El flag se comprueba en la base de datos** (en las funciones y políticas), no solo en la pantalla. Se prueban con datos inventados llamando a las funciones privadas que usará el proveedor.
- **Por qué:** regla de oro 2; así el propietario enciende cada cosa cuando la haya revisado.

### D-fase6-3 · La app instalada no enseña precios ni enlaces de pago
- **Decisión:** D-fase5-5 vale para todo lo de esta fase, también para el cliente. En Android e iOS no sale ningún importe, botón ni enlace de pago, ni "contrátalo en la web".
- **Por qué:** normas de Apple y Google.

### D-fase6-4 · Orden, carriles y ramas apiladas
- **Decisión:** carril C (sin `supabase/`): tarjetas y documentos. Empieza con el **5.5 (#149) en `main`**, porque toca `progress` y `e2e/`; el 6.2 no corre mientras otro PR use la base local. Carril D (base de datos y pantallas): **empieza con lo que esté fusionado** (como mínimo el 5.5) y sin otro chat usando la base local. No espera al 5.14 ni al 5.17: los desbloquea `docs/cambios/fase-5-decisiones-delegadas.md` (carril A), y el **5.17 quedará abierto** esperando el OK del propietario.
- Los PR 6.5 → 6.6 → 6.7 → 6.8 → 6.9 van en **ramas apiladas**: cada una sale de la anterior, su PR apunta a ella y cada función se redefine desde su última versión en la pila. Se fusionan en ese orden.
- **Antes de fusionar un PR que quedó abierto** (de la Fase 6 o de la 5, como el 5.17): se actualiza desde `main` (merge, sin `push --force`), se **reescriben las funciones que redefine a partir de la última versión fusionada** (renombrar la migración no basta), se pone una marca de tiempo posterior a la última de `main`, se regeneran los tipos y pasan **todos** los pgTAP.
- **Por qué:** dos migraciones que redefinen la misma función (`purge_member_data`, `export_my_data`, `delete_my_account`…) no dan conflicto en Git: la última fusionada desharía la otra sin que nadie lo vea.

### D-fase6-5 · PR críticos: se construyen y esperan el OK para fusionar
- **Decisión (del chat ARQUITECTO, por delegación):** 6.5 (cambia quién puede dar acceso a un negocio), 6.6 (libro de saldo), 6.8 (pagos y acceso) y 6.9 (sus pantallas) son críticos (D-148). Se construyen **solo en local y con su flag apagado**, y su PR **queda abierto, sin fusionar**, hasta que el propietario escriba el OK (P6-3): "Tienes mi OK para fusionar el PR 6.x: toca pagos o permisos, queda apagado." El 6.7 no es crítico, pero va apilado sobre el 6.5 y el 6.6: se construye ya y se fusiona después de ellos. El 6.8 y el 6.9 van arriba de la pila, así que nada de lo anterior depende de ellos.
- **Por qué:** D-148 pide el OK del propietario para fusionar lo que toca pagos o permisos, y una delegación general no lo es.

### D-fase6-6 · Qué lleva una tarjeta de récords · [Negocio]
- **Decisión:** imagen vertical 1080×1920 (9:16) con logo (o iniciales), nombre y colores del negocio, el ejercicio y el récord (peso máximo o RM estimado, D-129), la fecha y, si el coach lo ha puesto, su @usuario. También tarjeta de racha (4 y 12 semanas, D-130; la idea de "30 días seguidos" no encaja con rachas semanales) y de número de entrenos (10, 25, 50, 100). **Nunca** peso corporal, medidas, notas ni el nombre del cliente. En ejercicios de peso corporal solo hay tarjeta de lastre y repeticiones: **ni tarjeta de RM estimado ni cifra alguna derivada del total** (D-127, D-129), porque con ella se deduce el peso corporal. Gratis y en todos los planes. Respeta el interruptor de motivación del dueño (D-130).
- **Por qué:** la comparte el cliente en público; los datos de salud no pueden salir ni sin querer.

### D-fase6-7 · La imagen se dibuja en el dispositivo
- **Decisión:** con `canvas` del navegador, sin librerías. El modelo calcula qué se pinta (lista de textos y posiciones, probado con Vitest) y una capa fina lo dibuja. Se comparte con `shareOrDownloadFile` (`core/native`): menú del móvil en la app y descarga en la web. No se sube ni se guarda en ningún sitio. Si el logo no se puede cargar, salen las iniciales.
- **Por qué:** ya está instalado lo necesario y no hay nada nuevo que proteger.

### D-fase6-8 · Pase para un amigo · [Negocio]
- **Decisión:** el cliente activo (no en prueba) crea un pase de **7 días** y lo comparte. Quien entra es un miembro con `trial_ends_at`: no gasta plaza y vale "una prueba por cuenta y coach" (D-ideas-9). El pase es un `tenant_invites` **marcado con quién invitó** (`invited_by`), distinto del código de prueba del coach: no lo desactiva `create_trial_invite` ni lo enseñan las consultas del coach. Un pase activo por cliente, de **un solo uso**, y como mucho uno usado cada 30 días. Deja de valer si se apaga el flag o el ajuste, o si quien invitó deja de ser cliente activo con acceso. **El coach lo enciende** (columna propia, apagada por defecto) y ve quién invitó a quién. Sin descuentos ni "entrenar juntos sincronizados".
- **Condición:** `friend_pass` solo se enciende con personas reales si el borrado automático está **activo en ese entorno** (`private.trial_purge_active()`, 5.5, apagado por defecto); `create_friend_pass` lo comprueba.
- **Por qué:** el coach decide quién entra en su negocio, y un pase crea datos de salud que alguien tiene que borrar.

### D-fase6-9 · Libro de saldo
- **Decisión:** la recompensa de embajadores (y, más adelante, Alumni y el gimnasio de D-ideas-18) es **saldo a favor en céntimos que se descuenta de las facturas, nunca efectivo**. Un libro (`private.credit_entries`): importe, moneda, motivo, negocio, **id del cobro de origen** e id del evento (único). La base del porcentaje es lo cobrado de verdad, **sin impuestos ni la parte pagada con saldo**. Un reembolso o contracargo resta el 20 % de lo devuelto, **con tope en lo abonado por ese cobro**; si ese cobro no sumó, no resta. Si el reembolso llega antes que su cobro, se guarda y se aplica al llegar el cobro. El saldo va por moneda, sin mezclar.
- **Por qué:** sin enlazar cada reembolso con su cobro se resta de más o de menos.

### D-fase6-10 · Coaches embajadores · [Negocio]
- **Decisión:** cada negocio de pago tiene un código para invitar a otros coaches. El que invita gana el **20 % de cada cobro del invitado durante sus 12 primeros meses** (en pago anual, el 20 % de ese pago, una vez), como saldo a favor. Solo cuentan coaches que no tuvieran ya negocio; nadie se invita a sí mismo; el código se aplica en los 30 días siguientes a crear el negocio y antes del primer pago. Los 12 meses cuentan desde el **primer cobro** del invitado. Solo suma si el que invita está de pago en el momento del cobro. "Nunca pagó" se lee de `private.billing_events` y `tenant_subscriptions`. La cuenta que reclama no puede ser miembro (cliente, staff ni dueño) del negocio que invita, y hay tope de intentos. El abuso con otro email no se ve en la base: el 6.14 y el 6.16 deben comparar el cliente o el medio de pago del proveedor y poder anular apuntes, y las condiciones (6.3) lo dicen. El que invita ve **cuántos** entraron y su saldo, nunca quiénes son ni sus datos.
- **Por qué:** la idea original (20 % para siempre, 5 invitados = gratis de por vida) compromete el ingreso sin fecha de fin sin saber aún los precios (P5-D2). Es más fácil subirlo después que quitarlo.

### D-fase6-11 · Cobros del coach a sus clientes · [Negocio]
- **Decisión:** el coach cobra **en su propia cuenta del proveedor** (cuenta conectada con cobro directo): él es el vendedor, pone los precios, emite sus facturas, responde de impuestos y devoluciones. La plataforma **no se queda comisión** y nunca tiene el dinero. Solo cuota mensual; sin bonos ni extras. Se define y se paga solo en la web.
- **Por qué:** es lo que dice la idea (0 % extra) y lo que menos obligaciones nos crea. Se cierra con el abogado (6.3).

### D-fase6-12 · Cliente que no paga · [Negocio]
- **Decisión:** el estado del pago de cada cliente es `none`, `active`, `past_due` o `unpaid`. Con `past_due` todo funciona y ve un aviso (sin enlace en la app). El bloqueo automático lo **enciende cada coach** (apagado por defecto); con él, un `unpaid` deja de tener acceso como en una baja (D-055), sin borrar nada, y vuelve solo al pagar. Quien no tiene cuota definida nunca se bloquea. Si el flag `client_payments` se apaga, nadie queda bloqueado. Cada negocio guarda su cuenta conectada, y el negocio de un aviso **se deduce de esa cuenta**, nunca de sus metadatos (el coach controla su cuenta).
- **Por qué:** muchos coaches cobran fuera de la app; bloquear por defecto echaría a clientes que sí pagan.

### D-fase6-13 · Modo Alumni: bloqueado en esta tanda · decisión del chat ARQUITECTO por delegación
- **Decisión:** **no se construye** (ni base de datos, ni pantallas, ni compra) hasta P6-2: abogado y normas de Apple y Google (D-134). Lo que se quiere sigue siendo: el coach puede ofrecerlo al dar de baja, el alumni entrena por libre y **el coach no ve nada de lo que registre como alumni**; la idea de reparto es 20 % al coach.
- **Por qué:** la compra no se puede construir sin saber qué exigen las tiendas, y el diseño de acceso tenía huecos graves de privacidad.
- **Requisitos para el rediseño futuro** (hallazgos de la revisión):
  1. Los periodos alumni en una tabla (`tenant_id`, `user_id`, desde, hasta) que no se borra al volver y admite varios ciclos.
  2. Filtrar por una marca que ponga el **servidor al insertar y al actualizar**, no por `created_at` ni por fechas del móvil: cubrir los upsert de peso, medidas y set-up, las correcciones de entrenos y las subidas tardías. El filtro no depende del flag.
  3. Definir el modelo (rol, estado o tabla) y qué hace con un alumni cada función `security definer`, las plazas, `join_tenant_with_code`, `reactivate_client`, la purga y el borrado de la cuenta del coach. Volver a ser cliente exige una acción del propio alumni.
  4. Consentimiento de salud propio (texto nuevo), que se pueda dar y **retirar** en cualquier estado (RGPD art. 7.3), sin borrar lo que no toque.
  5. El acceso exige un estado de pago, con función idempotente y reembolsos; si el negocio queda suspendido, cancelado o borrado, el cobro se para.
  6. `my_spaces` devuelve la oferta y el estado; purga, exportación y borrado de cuenta cubren lo nuevo.

### D-fase6-16 · Datos nuevos de una persona: purga, exportación y borrado
- **Decisión:** cada dato nuevo de una persona entra, en la misma migración, en `private.purge_member_data`, `export_my_data` y `delete_my_account`. Las columnas que apuntan a quien invitó usan `on delete set null`; la purga las vacía y desactiva sus pases. Antes de borrar o dar de baja a alguien con suscripción, se apunta en una **cola privada "cancelar en el proveedor"**, sin datos personales, que sobrevive al borrado; el 6.14 la procesa.
- **Por qué:** si no, se seguiría cobrando a quien ya no está, o quedaría el uuid de alguien borrado.

### D-fase6-17 · Lo que la app necesita saber lo da la base de datos
- **Decisión:** el estado de pago y el bloqueo salen en `my_spaces` y en una lectura de la propia suscripción que **no pasa por `is_member`**; el pase propio y si está permitido, en `get_my_friend_pass`. Siempre solo de la propia persona, con flag y ajuste evaluados dentro.
- **Por qué:** un bloqueado no lee nada que pase por `is_member`, y la app daría errores de carga (como D-5.8-1).

### D-fase6-18 · Interruptores que dan acceso: columnas propias
- **Decisión:** "pase para un amigo" y "bloquear si no paga" son columnas de `tenants` con permiso de `update` solo en esa columna (política del dueño), **nunca** `tenants.settings` (ARQUITECTURA §8).

## Decisiones y tareas del propietario

| Nº | Qué | Recomendación de Claude | Bloquea |
|---|---|---|---|
| **P6-1** | Cuenta del proveedor con cobros a terceros (p. ej. Stripe Connect), en modo de prueba, con la guía del 6.4. Depende de P5-D5 y P5-3. | Después de P5-3. | 6.14 |
| **P6-2** | Abogado y tiendas: textos y preguntas del 6.3, y las normas de pago de Apple y Google para Alumni. | Junto con P5-4. | 6.10, 6.11, 6.15, 6.14 y encender cualquier flag |
| **P6-3** | OK escrito de D-fase6-5 para fusionar 6.5, 6.6, 6.8 y 6.9. | Darlo tras leer cada PR: quedan apagados. | Fusionar 6.5, 6.6, 6.8, 6.9 (y, por la pila, el 6.7) |
| **P6-4** | Antes de encender `friend_pass` con personas reales: encender el borrado de pruebas en ese entorno (en producción, con un OK nuevo: P5-D9 solo cubre local y staging). | No encenderlo antes. | `friend_pass` |
| **P6-D2** | Revisar las decisiones **[Negocio]** (D-fase6-6, 8, 10 a 12) y la de Alumni (D-fase6-13). | Al cerrar la fase. | Encender los flags |

## Lo que debe saber el siguiente

- Los bloques y el orden están en `docs/PROMPTS.md` §10. El carril C espera al 5.5 en `main`.
- El D-fase6-14 (precio y reparto de Alumni) y el D-fase6-15 (tiendas) se han quitado: quedan dentro de D-fase6-13.
- El resumen de la fase (6.13) actualiza `CONTEXTO.md` y `docs/ESTADO.md`.

## Deuda

- Modo Alumni: rediseño completo cuando esté P6-2.
- Descuentos por traer un amigo, bonos y extras del coach: sin diseñar.
- Directorio público: cuando haya decenas de coaches (D-053).
