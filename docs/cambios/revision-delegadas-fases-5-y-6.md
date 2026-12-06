# Hoja de revisión: decisiones tomadas por delegación (Fases 5 y 6)

- **Fecha:** 2026-12-07
- **PR:** rama `docs/pulido-docs` (solo documentación)

Es la tarea **P6-D2** del propietario. Su palabra (2026-12-06): «al final de la fase 6 revisaré ya la fase 5 también e iremos corrigiendo si hace falta». Todas las filas están **decididas por Claude por delegación** (el chat orquestador o un agente), no por el propietario, salvo donde se dice lo contrario. Cada fila dice dónde está escrita la decisión y **qué cambia si no te gusta**.

Cómo corregir una: dilo en un chat. Un agente escribe un archivo nuevo en `docs/cambios/` que diga «Sustituye a D-x» (README de `docs/cambios/`). Una migración ya fusionada no se edita: se crea otra.

## Fase 5 (planes y pagos)

| Decisión | Dónde | Qué cambia si no te gusta |
|---|---|---|
| **P5-D1 y P5-D2** · Planes `free` 3, `starter` 15, `pro` 40, `studio` 100, `max` 500 clientes; 19, 39, 79 y 199 € al mes; anual a 10 meses | `fase-5-decisiones-delegadas.md`, `5.14-precios-reales.md` | Una migración nueva con otros límites o precios (los anteriores se desactivan, no se borran) y los precios de Stripe a mano (`guia-pagos.md`). Ningún negocio puede perder plazas |
| **P5-D3** · Se mantiene `free`; sin prueba de la cuenta del coach | `fase-5-decisiones-delegadas.md` | Añadir una prueba para el coach: diseño y migración nuevos |
| **P5-D4** · Solo EUR, precios sin IVA | `fase-5-decisiones-delegadas.md`, D-5.15b-3 | Otra moneda necesita su propio precio, migración y cambiar la comprobación de EUR del cobro |
| **P5-D5** · Proveedor Stripe | `fase-5-decisiones-delegadas.md`, `guia-pagos.md` §11 | Cambiar de proveedor afecta solo a las 4 funciones de `supabase/functions/` (la base de datos habla de «proveedor») |
| **P5-D6** · Se contrata solo en la web | `fase-5-decisiones-delegadas.md`, D-fase5-5 | Contratar en la app implica las normas de pago de Apple y Google (6.3) y mostrar precios en el móvil |
| **P5-D7** · Datos de un negocio cancelado: 90 días | `5.17-negocio-cancelado.md` (PR 159, abierto) | Un número distinto en la función de borrado, antes de fusionar |
| **P5-D8** · Los cobros del coach a sus clientes pasan a la Fase 6 | `fase-5-decisiones-delegadas.md`, D-fase6-11 | Reordenar la Fase 6 |
| **P5-D9** · OK al borrado automático de pruebas **solo en local y staging**, nunca producción | `fase-5-decisiones-delegadas.md`, D-5.5-1 | Encenderlo en producción necesita tu OK nuevo (P6-4): `select private.set_trial_purge(true)`, sin migración |
| **P5-D10** · OK a la extensión `pg_cron` | `fase-5-decisiones-delegadas.md` | Sin ella no hay tarea diaria de borrado |
| **D-5.5-1 a 5** · El borrado nace apagado; no borra con el negocio suspendido o cancelado; `purge_at` solo si de verdad se va a borrar; 7 días completos desde lo último que ocurra | `5.5-borrado-de-pruebas.md` | Plazos u orden: migración nueva que redefine `purge_expired_trials` |
| **Plan lleno** · quien quiere contratar y el coach no tiene plazas recibe `plan_full` y su plazo sigue corriendo: puede borrarse sin haber podido contratar | `5.5-borrado-de-pruebas.md` («para que lo revise el propietario») | Pausar el plazo mientras no haya plazas: migración nueva |
| **D-5.5b-1 y 2** · Encender el borrado siempre reinicia la fecha; el bloqueo `for no key update` no tiene test | `5.5b-deuda-borrado-de-pruebas.md` | Test de concurrencia con otra herramienta que pgTAP |
| **D-5.14-1** · Catálogo en una migración, no en el seed | `5.14-precios-reales.md` | Mover a datos editables desde un panel: tarea nueva |
| **D-5.15-1 a 8** · Solo se atienden los avisos de suscripción; el plan solo cambia con el aviso; `past_due` = todo funciona; `unpaid`/`paused` = suspendido; precio sin enlazar = 422; negocio sale de los metadatos de la suscripción | `5.15-cobro-proveedor.md` | Cambiar la tabla de estados: función `billing-webhook` y su test |
| **D-5.15b-1** · Un negocio en `past_due` puede **subir** de plan, facturando la diferencia en la renovación | `5.15b-endurecimiento-cobro.md` | Prohibirlo: `already_on_plan`/estado en `billing-checkout` |
| **D-5.15b-2 y 3** · `tenant_mismatch` no se reintenta (200); solo EUR por ahora | `5.15b-endurecimiento-cobro.md` | Reintentar o avisar a mano |
| **D-5.16-1 a 3** · El cliente del proveedor sale de la base de datos; las facturas enseñan lo mínimo; sin portal sin suscripción | `5.16-portal-facturacion.md` | Más o menos datos en la lista de facturas |

## Fase 6 (crecimiento)

| Decisión | Dónde | Qué cambia si no te gusta |
|---|---|---|
| **D-fase6-5** · Los PR críticos (6.5, 6.6, 6.8, 6.9) se construyen apagados y esperan el OK P6-3 | `fase-6-diseno.md` | Nada se fusiona sin tu OK escrito: es tu control |
| **D-fase6-6 · [Negocio]** · Tarjetas de récords: 1080×1920, solo récords, racha (4 y 12 semanas) y entrenos (10, 25, 50, 100); nunca peso corporal, medidas ni nombre | `fase-6-diseno.md`, `6.1-tarjetas-modelo.md`, `6.2-tarjetas-compartir.md` | Más o menos tarjetas: cambia `progress/model/` y su test. En peso corporal solo la de lastre |
| **D-6.1-1 a 4 y D-6.2-1 a 6** · «Compartir» vive en la pestaña de logros; vista previa; racha histórica; @usuario vacío no se pinta | `6.1-…`, `6.2-…` | Pantalla y modelo de las tarjetas |
| **D-fase6-8 · [Negocio]** · Pase para un amigo: 7 días, de un solo uso, uno activo por cliente, uno usado cada 30 días, lo enciende el coach; exige el borrado de pruebas activo | `fase-6-diseno.md`, `6.5-pase-amigo.md` (PR 163) | Plazos y límites: migración nueva sobre `create_friend_pass`. **Un pase sin usar no caduca** (apagar y encender el ajuste lo revive) |
| **D-fase6-10 · [Negocio]** · Embajadores: 20 % durante 12 meses desde el primer cobro, como saldo, nunca efectivo; el dueño ve solo cuántos y su saldo, no quiénes | `fase-6-diseno.md`, `6.6-embajadores.md` (PR 164) | Porcentaje y meses: constantes de la migración. Saldo en efectivo: cambia el modelo legal (6.3) |
| **D-fase6-9** · Libro de saldo en el esquema `private`, sin permisos (excepción de ARQUITECTURA §8) | `fase-6-diseno.md`, `6.6-embajadores.md` | La excepción la fusionas tú con el OK de 6.6 |
| **6.6** · La exportación del dueño **no incluye su saldo**; con un solo invitado los apuntes con fecha e importe pueden identificarlo; el límite de 30 días se reinicia si se purga a quien invitó | `6.6-embajadores.md` | Incluir el saldo y agrupar por mes: migración nueva |
| **D-fase6-11 · [Negocio]** · El coach cobra en **su** cuenta del proveedor, sin comisión nuestra, solo cuota mensual | `fase-6-diseno.md`, `6.4-guia-cobros-coach.md` | Comisión: cambia el modelo y el texto legal |
| **D-fase6-12 · [Negocio]** · Estados de pago `none`/`active`/`past_due`/`unpaid`; el bloqueo lo enciende cada coach; sin cuota definida nunca se bloquea | `fase-6-diseno.md`, `6.8-cuotas-clientes.md` (PR 165) | Bloqueo por defecto o plazos: migración nueva sobre `is_member` |
| **D-fase6-13** · Modo Alumni: no se construye hasta P6-2 (abogado y normas de Apple y Google) | `fase-6-diseno.md`, `legal-fase-6/modo-alumni.md` | Es tuyo decidir cuándo desbloquearlo |
| **D-fase6-16, 17 y 18** · Datos nuevos entran en purga, exportación y borrado; lo que la app necesita lo da la base de datos; interruptores que dan acceso con columna propia | `fase-6-diseno.md` | Reglas de seguridad: cambiarlas es cambiar ARQUITECTURA |
| **D-6.3-2** · Dos propuestas sin decidir: que el saldo se pierda al darse de baja y que quien invita sepa que su pase se usó, pero no quién | `6.3-legal-fase-6.md` | Se deciden con el abogado (P6-2) |
| **D-6.7-1 a 6** · @usuario siempre visible al dueño; el pase exige flag e interruptor; sin importes ni porcentajes en la app nativa; nombres vía los miembros | `6.7-pase-y-embajadores.md` (PR 166, rama apilada) | Pantallas |
| **D-6.12-1** · Una guía por fase de staging, sin editar la anterior | `staging-fase-6.md` | Ya sustituido por `staging-al-dia.md` |

## Sin decidir (necesitan tu respuesta)

- Aviso por email al dueño a los 60 días antes de borrar un negocio cancelado (5.17) y cómo borrar los logos de Storage.
- Si la exportación del embajador debe incluir su saldo (6.6).
- Cuándo se desbloquea Alumni (P6-2).
