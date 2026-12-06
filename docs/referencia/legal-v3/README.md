# Textos legales v3 — BORRADOR para el abogado

> **BORRADOR pendiente de revisión legal.** Nada de esta carpeta está en la app ni se ha aceptado. Es para la tarea **P5-4** de `docs/PROMPTS.md` §9: el propietario le da al abogado esta carpeta junto con la de la versión 2 (`docs/referencia/legal-para-el-abogado.md`).

## Qué hay

Lo que añade la Fase 5 (planes y pagos) y lo que conviene adelantar de la IA (D-fase5-17). Completa los textos v2 (PR 4.8, D-fase4-18), no los sustituye.

| Archivo | Qué es | Dónde iría en la app |
|---|---|---|
| `suscripcion-coaches.md` | Condiciones de suscripción para coaches: planes, renovación, cambio de plan, cancelación, pago pendiente y suspensión, datos al cancelar | Nueva sección de las condiciones para coaches (`/legal/coach-terms`) |
| `reembolsos.md` | Política de reembolsos (aplazada del 4.8) | Página nueva o sección de las condiciones para coaches |
| `pruebas-gratuitas.md` | Lo que acepta quien entra con un código de prueba, la propuesta de borrado a los 7 días (pendiente de P5-D9) y "esta cuenta ya probó" | Términos de uso (`/legal/terms`) y política de privacidad (`/legal/privacy`) |
| `ia.md` | Google como subencargado, consentimiento ampliado para la IA y "tu coach puede leer esta conversación" | Política de privacidad, consentimiento de salud y anexo de encargado |
| `preguntas-para-el-abogado.md` | Las preguntas concretas, numeradas | — |

## Cómo leer los huecos

Lo que todavía no ha decidido el propietario va entre corchetes con la decisión de la que depende, por ejemplo **[precio, P5-D2]** o **[proveedor de pagos, P5-D5]**. No hay ningún importe real en estos textos.

Dos cosas las decidió **Claude por delegación del propietario** (`docs/cambios/fase-5-decisiones-delegadas.md`) y el propietario todavía las tiene que revisar:

- **P5-D9:** el borrado automático de los datos de las pruebas que no contratan (PR 5.5), solo en local y staging.
- **P5-D10:** la extensión `pg_cron` de Supabase, que lo hace cada día.

El borrado está construido pero **apagado en producción**: si el abogado lo da por bueno, el texto se queda; si no, no se enciende.

## Qué hace ya la app (Fase 5)

Para que el abogado sepa qué es real y qué es propuesta:

| Qué | Estado |
|---|---|
| Precios en céntimos por plan, intervalo (mensual o anual) y moneda | En la base de datos (PR 5.1), con precios **inventados** en local |
| Suscripción de cada negocio (plan, estado, fin del periodo) | En la base de datos (PR 5.1); solo la lee el dueño |
| Estado del negocio (al día, pago pendiente, suspendido, cancelado) y quién entra en cada uno | Hecho en la base de datos (PR 5.2, #139); las pantallas, en el 5.9 |
| Códigos de prueba, clientes en prueba y "esta cuenta ya probó" | En revisión (PR 5.4, #142), sin fusionar |
| Borrado automático de las pruebas | Construido (PR 5.5) y **apagado en producción**; pendiente de revisión |
| Cobrar de verdad | No. Espera a la cuenta del proveedor (P5-3) y a la revisión de estos textos (P5-4, P5-7) |
| Precios en la app del móvil | Nunca: solo en la web (D-fase5-5) |
| IA | No existe. Llegará con la nutrición, en otra fase (D-fase5-17) |

## Al volver el abogado

Un agente pasa sus cambios a la app en `en` y `es` (como en el 4.8, D-4.8-1), quita la marca de borrador y sube `TERMS_VERSION` para que todos acepten la versión definitiva (D-060). Hasta entonces no se cobra a ningún coach (P5-7).
