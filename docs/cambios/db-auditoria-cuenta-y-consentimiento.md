# Auditoría · borrar cuenta con suscripción y consentimiento de salud al irse

Fecha: 2026-12-21 · Rama `db/auditoria-cuenta-y-consentimiento`

## Qué cambió

Migración `20261209100000_audit_account_and_consent.sql` (nada se relaja):

1. **`delete_my_account`** lanza `owner_has_active_subscription` si el dueño tiene una suscripción `active` o `past_due` sin `cancel_at_period_end`: borrar el negocio no cancela el cobro en el proveedor. La app (`DeleteAccountSection`) muestra «Cancela tu suscripción en Plan y facturación antes de borrar la cuenta» con enlace a `/coach/billing`. El hook lee antes la suscripción (con espera máxima de 1,5 s) para no quitar el logo si el borrado va a fallar; si no puede leerla, manda la base de datos.
2. **`leave_coach`** retira el consentimiento de salud de ese negocio y borra lo mismo que `withdraw_health_consent` (peso, medidas, notas), con su registro `health_consent.withdrawn`. **`has_health_consent`**, para el coach, exige además que el cliente esté de alta (`status = 'active'`): quien se va o es dado de baja deja de compartir peso y medidas aunque el consentimiento siga.

## Decisiones (decididas por Claude por delegación)

- **D-aud2-1.** Una suscripción con `cancel_at_period_end` ya no cobra más y no bloquea el borrado.
- **D-aud2-2.** Al dejar al coach se borran los datos de salud (igual que retirar el consentimiento): si vuelve, tiene que dar el consentimiento otra vez.
- **D-aud2-3.** La condición «de alta» vive en `has_health_consent` (no en cada política): las políticas de lectura del coach de `body_weights` y `body_measurements` la heredan.

## Tests

pgTAP `44_audit_account_and_consent` (11): sin la migración fallan 8. Vitest: error nuevo en `DeleteAccountSection`.

## Deuda

- Ninguna nueva.
