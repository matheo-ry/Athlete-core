# Pulido de documentación (después de la Fase 6)

- **Fecha:** 2026-12-07
- **PR:** rama `docs/pulido-docs` (solo documentación)

## Qué cambió

- **Guía única de staging:** `docs/cambios/staging-al-dia.md` (15 migraciones, 35 archivos de tests); `CONTEXTO.md` y `docs/ESTADO.md` apuntan a ella.
- **`docs/referencia/guia-pilotos.md`:** «Ampliar el plan del coach» con los planes reales (`free` 3, `starter` 15, `pro` 40, `studio` 100, `max` 500) y con `private.apply_subscription_change` en vez de un `update` suelto.
- **`docs/referencia/guia-pagos.md`:** planes y precios reales (tabla con `max`), las cuatro funciones (`billing-checkout`, `billing-webhook`, `billing-portal`, `billing-invoices`) y solo los tres eventos que atiende el webhook.
- **`docs/PANEL-PROPIETARIO.md`:** todas las tareas P4, P5 y P6 del propietario en una página; enlazado desde `README.md`, `CONTEXTO.md` y `docs/ESTADO.md`.
- **`docs/cambios/revision-delegadas-fases-5-y-6.md`:** todas las decisiones por delegación, con dónde están y qué cambia si no gustan (P6-D2).
- **`docs/referencia/paquete-abogado.md`:** las preguntas de la v2, la v3 y la Fase 6, sin repetir (27).
- **Marcas desfasadas:** avisos de estado en `docs/PROMPTS.md` §9 y §10; `CONTEXTO.md` y `docs/ESTADO.md` al día.
- **`EMPEZAR-AQUI.md` y `README.md`** para quien llega nuevo; **README de módulo** de `workouts`, `programs`, `exercises`, `clients` y `progress`.

## Decisiones

Ninguna nueva de producto. Una de forma: D-staging-al-dia-1 y D-paquete-abogado-1 (en sus archivos).

## Lo que debe saber el siguiente

- Las cifras de staging (15 migraciones, 35 archivos) son de hoy; si se fusionan más migraciones, hay que actualizarlas.
- No se tocan `supabase/`, `ARQUITECTURA.md`, `AGENTS.md` ni los PR abiertos (159, 163 a 166 y 168).

## Deuda

- Falta revisar el resto de `README.md` de carpetas (`src/core/*`) con el mismo criterio.
