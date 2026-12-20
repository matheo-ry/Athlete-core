# Docs — excepciones del esquema `private` en ARQUITECTURA §8

- **Fecha:** 2026-12-21
- **PR:** rama `docs/arquitectura-excepciones-8`. Toca `docs/ARQUITECTURA.md` (zona protegida) porque el propietario autorizó el 2026-12-20 terminar todo lo pendiente.

## Qué cambió

`docs/ARQUITECTURA.md` §8 tiene una sección nueva, «Excepciones documentadas: el esquema `private` (Fases 4 a 6)», con las 14 tablas de `private` que existen en `supabase/migrations/`, cada una con su porqué en una línea, en tres grupos:

- Sin `tenant_id`: `rate_limit_hits`, `trial_purge_settings`, `billing_anomalies`, `purged_tenants_log`, `referral_events`, `referral_pending_refunds`, `client_payment_events` y `provider_cancellations`.
- Con negocio pero sin la plantilla: `billing_events`, `referral_codes`, `referrals`, `referral_charges`, `credit_entries` y `connected_accounts`.
- Una regla para el futuro: una tabla nueva en `private` se justifica allí, en el mismo PR que la crea.

Se comprobó que las tablas de `public` sin `tenant_id` ya estaban documentadas (`profiles`, `plans`, `features`, `plan_features`, `plan_prices`, `exercise_library`); `trial_usages` y `tenant_subscriptions` sí llevan `tenant_id`.

## Decisiones

- **D-arq-excepciones-1:** se agrupan por motivo en lugar de una lista plana de 14 líneas. Por qué: la sección tiene que seguir siendo corta y dejar claro qué comparten (RLS sin políticas, `revoke all`, solo funciones `security definer`).

## Lo que debe saber el siguiente

- Cierra la deuda anotada en `5.15b-endurecimiento-cobro.md` y `5.15c-endurecimiento-cobro-2.md` (nota de excepción para `billing_anomalies`).
- Solo documentación: ninguna migración ni código.

## Deuda

- Ninguna nueva.
