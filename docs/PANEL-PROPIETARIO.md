# Panel del propietario

Todo lo que solo puedes hacer tú, en una página y en lenguaje llano. Los agentes no pueden (ni deben) crear cuentas, poner claves ni tocar producción. Si una tarea te frena, dilo en un chat y se reordena.

Última revisión: 2026-12-21. El estado de cada fase está en `docs/ESTADO.md`.

## Cómo leer esta página

- **Qué** es la tarea y **por qué** importa. **Cuándo** es el orden recomendado. **Guía** es el archivo con los pasos exactos.
- Códigos: **P4** (Fase 4, pilotos), **P5** (Fase 5, planes y pagos), **P6** (Fase 6, crecimiento). El detalle técnico está en `docs/PROMPTS.md` §8, §9 y §10.
- **Nunca** pegues una clave en un archivo, en un chat o en un Pull Request. Las claves van en los secretos de Supabase, de GitHub o de Cloudflare. A un agente le dices el **nombre** del secreto, no su valor.

## 1. Lo primero (esta semana)

| Tarea | Qué haces | Por qué | Guía |
|---|---|---|---|
| **P4-4 y P5-5 · Poner staging al día** | Aplicar las 23 migraciones que faltan (de la 23 a la 45) en el proyecto de pruebas y pasar los tests | Sin ello fallan dejar a un coach, borrar y exportar, y no existe nada de planes ni pruebas | `docs/cambios/staging-al-dia.md` |
| **P4-9 · Nombre, icono e identificador** | Decidir cómo se llama la app en las tiendas, el icono (PNG 1024 × 1024) y el identificador (hoy provisional: `app.athletecore.mobile`) | El identificador **no se puede cambiar** tras la primera subida a Google Play | `docs/referencia/fichas-de-tienda.md` |
| **P4-5 · Google Play** | Cuenta de desarrollador (25 USD), crear la app, la clave de firma y subir el AAB a prueba interna | Las cuentas tardan: empieza pronto | `docs/referencia/guia-google-play.md` |
| **P4-6 · Apple** | Apple Developer Program (99 USD al año), crear la app y la clave de API para TestFlight | Igual: tardan | `docs/referencia/guia-ios.md` |

## 2. Cuentas de la web (Fase 4)

| Tarea | Qué haces | Guía |
|---|---|---|
| **P4-1 · Sentry** | Cuenta en sentry.io (región UE), proyecto «athlete-core» y copiar el DSN a Cloudflare y a tu `.env.staging.local` | `docs/cambios/4.1-avisos-de-errores.md` |
| **P4-2 · Cloudflare Pages** | Publicar la web (cuenta gratuita, repositorio, variables) | `docs/referencia/guia-cloudflare-pages.md` |
| **P4-3 · Dominio** | Comprar el dominio y ponerlo en Pages, en Supabase y en Resend | PROMPTS §8 |
| **P4-8 · Entrar con Google y Apple** | Proyecto de Google Cloud y claves de Apple; los secretos van en Supabase → Auth | PROMPTS §8 |
| **P4-10 · Avisos de caídas** | Un monitor gratuito de la web cada 5 minutos | PROMPTS §8 |
| **P4-11 · Resend** | Decidir si 100 emails al día bastan para los pilotos | `docs/referencia/guia-pilotos.md` |

## 3. Textos legales y precios

| Tarea | Qué haces | Por qué |
|---|---|---|
| **P4-7 y P5-4 · Abogado** | Darle `docs/referencia/paquete-abogado.md` (todo junto: v2, v3 y Fase 6, con sus preguntas) | Ningún usuario real puede registrarse hasta que lo revise (D-060). Con sus cambios, un agente los pasa a la app |
| **P6-2 · Abogado y tiendas (Fase 6)** | Lo mismo para los textos del pase, embajadores, cobros del coach y Alumni, y las normas de pago de Apple y Google | Bloquea el Modo Alumni y encender cualquier función nueva |
| **P5-1 · Precios con los pilotos** | Preguntar a 3–5 coaches cuánto pagan hoy y cuánto pagarían | Los precios actuales (19, 39, 79 y 199 € al mes) los puso Claude por delegación: provisionales |
| **P5-2 · Asesor fiscal** | IVA de ventas a otros países de la UE (OSS), facturas y si el precio lleva IVA | Decide cómo se configura Stripe Tax |

## 4. Cobros (Stripe)

| Tarea | Qué haces | Cuándo | Guía |
|---|---|---|---|
| **P5-3 · Stripe en modo de prueba** | Cuenta, productos y precios, portal, webhook y dos secretos en Supabase de staging | Cuando quieras probar el cobro (no cobra dinero de verdad) | `docs/referencia/guia-pagos.md` |
| **P6-1 · Stripe Connect** | Cuenta para que los coaches cobren a sus clientes, en modo de prueba | Después de P5-3 | `docs/referencia/guia-cobros-coach.md` |
| **P5-7 · Cobrar de verdad** | Activar la cuenta real, precios reales, claves reales en **producción** y encender `billing_checkout` | Solo con el cobro probado en staging **y** los textos aprobados por el abogado | `docs/referencia/guia-pagos.md` |
| **P5-6 · Cuenta de Gemini** | Clave de pago para la nutrición e IA | Mucho más adelante (después de los pilotos) | PROMPTS §9 |

## 5. Pilotos y pruebas

| Tarea | Qué haces |
|---|---|
| **P4-12 · Pilotos** | Elegir 3–5 coaches y seguir `docs/referencia/guia-pilotos.md` (incluye cómo ampliarles el plan) |
| **P4-13 y P5-8 · Prueba completa** | Al cerrar cada fase, probar como coach y como cliente en la web y en Android, y anotar lo que falle |
| **P6-4 · Borrado de pruebas** | **Antes** de dar códigos de prueba o encender el pase para un amigo con personas reales: encender el borrado automático en ese entorno. En producción necesita un OK nuevo tuyo |

## 6. OK escritos para fusionar (los pides tú, por escrito)

Estos cambios se fusionaron el 2026-12-20 con tu OK escrito y están **apagados**. Ya no queda ninguno abierto; si aparece un PR crítico nuevo, se te pedirá el OK en el chat de fusión (D-148).

| PR | Qué toca | Cómo se da el OK |
|---|---|---|
| 5.17 (PR 159) | Borra un negocio cancelado hace más de 90 días, a mano | Fusionado. No hay aviso automático a los 60 días (D-5.17-4): antes de ejecutar el borrado, avisa tú al coach |
| 6.5, 6.6, 6.8 y 6.9 (PR 163, 164, 165 y 168) | Pase para un amigo, embajadores, cuotas de los clientes y sus pantallas | Fusionados con el OK P6-3 |
| 6.7 (PR 166) | Pantallas del pase y embajadores | Fusionado después del 6.5 y el 6.6 |

## 7. Revisar lo que se decidió por ti

Dijiste: «al final de la fase 6 revisaré la fase 5 también e iremos corrigiendo si hace falta». Todo lo que Claude decidió por delegación está en una tabla, con qué cambia si no te gusta: `docs/cambios/revision-delegadas-fases-5-y-6.md`. Esa tabla es **P6-D2**.

## 8. Qué viene después: Fase 8 (decide el propietario)

La Fase 7 (copiloto del coach sin IA) está hecha y **encendida para todos** (flag `insights`): pestaña «Resumen» en la ficha del cliente, radar con dos avisos nuevos y racha con el objetivo de la rutina. Para apagarlo en un negocio concreto se usa una excepción de flag. No requiere nada tuyo.

Los agentes no tienen ninguna tarea lista. Lo que sigue lo eliges tú entre las opciones de `docs/cambios/fase-7-opciones.md` (la F ya está hecha):

| Opción | Qué te pide antes |
|---|---|
| A · Cerrar la Fase 6 (encender flags uno a uno en staging y luego producción) | P6-4, borrado de pruebas, antes del pase para un amigo |
| B · Cobros del coach a sus clientes (6.14) | Cuenta de Stripe con Connect (P6-1) y abogado (P6-2) |
| C · Modo Alumni | Abogado y normas de Apple y Google (P6-2) |
| D · Saldo de embajadores en la factura (6.16) | Cuenta del proveedor y cobro en uso real |
| E · Nutrición | Pilotos funcionando, abogado y cuenta de Gemini de pago (P5-6) |
| G · Directorio de coaches y H · vídeos 3D | Decenas de coaches / servicio de vídeo de pago |
| I · Solo pulir y esperar a los pilotos | Los pilotos (P4-12) |

Mientras tanto, si lo prefieres, el siguiente paso útil es el de la sección 1: staging al día y las cuentas de tiendas, que ya no dependen de ningún agente.

## 9. Lo que hacen los agentes mientras tanto

Pulir, documentar y arreglar lo que no toca dinero, permisos ni producción. Si algo de esta página se queda sin hacer, el proyecto sigue, pero **no hay pilotos reales ni cobro**.
