# Consentimiento de salud: cada cliente lee su fila aunque esté dado de baja

Fecha: 2026-12-21 · Rama `db/consentimiento-propio-archivado`

## Qué cambió

Migración `20261209140000_health_consent_own_row.sql`: `health_consents_read` deja que el cliente lea **su propia fila** también si está `archived` (antes, solo de alta). Así la app (PR 241) enseña «Retirar permiso de salud» únicamente si el permiso sigue vigente. El coach sigue viendo solo los consentimientos de clientes de alta (`is_active_client`).

## Decisiones (decididas por Claude por delegación)

- **D-aud2-9.** La rama propia es `user_id = auth.uid()` sin mirar el estado: una fila de consentimiento solo existe para quien fue cliente, y leer la propia no expone nada de nadie más.

## Tests

pgTAP `47_health_consent_own_row` (6): A se va y sigue leyendo la suya; el coach solo ve la de B; nadie ve la de otros. Sin la migración falla el primero.

## Deuda

- Ninguna nueva.
