# Fase 5 — Decisiones P5-D tomadas por delegación

- **Fecha:** 2026-12-06
- **PR:** el del 5.5 (rama `db/borrado-de-pruebas`)

**Decididas por Claude por delegación del propietario (2026-12-06); las revisa al final de la Fase 6.**

El propietario no dijo ninguna de las decisiones de la tabla: las tomó el chat orquestador (Claude) al recibir su delegación. De él es solo la cita de abajo.

## Las palabras del propietario

Tal como las transmitió el chat orquestador al chat del carril A:

> "POR AHORA NECESITO QUE ENTRES EN MODO AUTOMATICO Y TERMINES TODO CON TU CRITERIO Y TODO LO QUE HEMOS HABLADO, LAS COSAS Q FALTAN POR DECIDIR EN LA 5 DECIDELAS TU, Y POR AHORA AVANZA TODO TU SOLO, AL FINAL DE LA FASE 6 REVISARE YA LA FASE 5 TAMBIEN E IREMOS CORRIGIENDO SI HACE FALTA"

## Qué cambió

Quedan decididas las P5-D de `fase-5-diseno.md`, siguiendo sus recomendaciones.

## Decisiones

| Nº | Decisión |
|---|---|
| **P5-D1 y P5-D2** | Planes `free` 3, `starter` 15, `pro` 40, `studio` 100 y uno nuevo, `max`, de 500 clientes. Al mes en EUR: 19, 39, 79 y 199 (`free`, sin precio). El anual, a precio de 10 meses. **Provisionales y editables.** Ningún negocio pierde plazas: los `studio` que hoy no tienen límite pasan a `max`. |
| **P5-D3** | Se mantiene el plan `free`; sin prueba de la cuenta del coach. |
| **P5-D4** | Solo EUR y precios sin IVA. |
| **P5-D5** | Proveedor de pagos: **Stripe**. |
| **P5-D6** | Se contrata solo en la web. |
| **P5-D7** | Los datos de un negocio cancelado se guardan **90 días**. |
| **P5-D8** | Los cobros del coach a sus clientes pasan a la **Fase 6**. |
| **P5-D9** | El orquestador (no el propietario) da el OK al borrado automático de las pruebas caducadas, y lo limita a **local y staging, nunca producción**. |
| **P5-D10** | OK a la extensión `pg_cron`. |

P5-D11 ya la había dado el propietario (PR 5.1). D-fase5-1 sigue en pie: sin cuentas, claves ni cobros.

## Lo que debe saber el siguiente

- El propietario **no ha visto** todavía estas decisiones una a una. Al revisar la Fase 6, lo que cambie va en un archivo nuevo.
- P5-D9 no cubre producción: por eso el borrado nace apagado (D-5.5-1).

## Deuda

Ninguna.
