# Auditoría · borrar cuenta con suscripción y consentimiento de salud al irse

Fecha: 2026-12-21 · Rama `db/auditoria-cuenta-y-consentimiento`

## Qué cambió

Migración `20261209120000_audit_account_and_consent.sql` (nada se relaja):

1. **`delete_my_account`** lanza `owner_has_active_subscription` si el dueño tiene una suscripción `active` o `past_due` sin `cancel_at_period_end`: borrar el negocio no cancela el cobro en el proveedor. La app (`DeleteAccountSection`) muestra «Cancela tu suscripción en Plan y facturación antes de borrar la cuenta» con enlace a `/coach/billing`. El hook lee antes las suscripciones de todos sus negocios a la vez (espera máxima 1,5 s en total por lectura) para no quitar el logo si el borrado va a fallar; si alguna lectura no es concluyente, no se quitan los logos (mejor un archivo huérfano) y manda la base de datos.
2. **Quien deja al coach deja de compartir su salud, sin borrar nada.** `has_health_consent`, para el coach, exige además que el cliente esté de alta (`status = 'active'`); `health_consents_read` tampoco le enseña un «consentimiento dado» de quien no está de alta (nueva `is_active_client`, que solo responde a quien ya puede verlo, porque las políticas no leen `tenant_members` directamente). `leave_coach` no cambia.

## Decisiones (decididas por Claude por delegación)

- **D-aud2-1.** Una suscripción con `cancel_at_period_end` ya no cobra más y no bloquea el borrado.
- **D-aud2-2 (corregida por ARQUITECTO).** Al irse, NO se retira el consentimiento ni se borra peso, medidas o notas: lo contradiría D-055, el aviso de la app y la política de privacidad (retention.p2, rights.p2: se guardan por si vuelve), y sería irreversible sin aviso. La exposición se resuelve con la mitad de lectura. El cliente dado de baja podrá retirar su permiso desde la app en un PR aparte (carril B).
- **D-aud2-3.** La condición «de alta» vive en `has_health_consent` (no en cada política): las políticas de lectura del coach de `body_weights` y `body_measurements` la heredan.

## Tests

pgTAP `44_audit_account_and_consent` (12): sin la migración fallan casi todas. Vitest: error nuevo en `DeleteAccountSection`.

## Deuda

- Ninguna nueva.
