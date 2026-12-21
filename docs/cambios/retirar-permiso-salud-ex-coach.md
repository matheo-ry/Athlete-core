# Retirar el permiso de salud de un coach anterior (RGPD 7.3)

- **Fecha:** 2026-12-21
- **Rama:** `feat/retirar-permiso-salud`

## Qué cambió

Un cliente dado de baja (o que dejó a su coach) puede retirar desde la app el permiso de datos de salud que dio a ese negocio:

- `FormerCoachConsents` (en `app/`) lista los espacios del cliente con `status = 'archived'` y, en cada uno, "Retirar permiso de salud" (zona táctil `min-h-11`) con confirmación que explica qué se borra (peso, medidas y notas de entrenos y de día; los entrenos se quedan) y que no se puede deshacer. Sale en la pantalla de bienvenida ("Ya no tienes acceso a …") y en "Mis espacios".
- `useWithdrawHealthConsentFor(tenantId)` (`core/tenancy`): llama a `withdraw_health_consent` para un negocio concreto (no solo el activo) y limpia la caché de datos de salud de ese negocio.
- `HealthConsentChange` gana `not_granted` (`consent_not_granted` de la RPC): "no tenías ningún permiso dado" se enseña como información, no como error. Las dos pantallas del consentimiento activo lo tratan como `error`.
- i18n en/es (`app.spaces.healthConsent.*`).

Tests: `FormerCoachConsents.test.tsx` (botón de 44 px, confirmación, retirar, cancelar, `not_granted`, error). Mutantes verificados.

## Para el carril A (base de datos)

La política `health_consents_read` solo deja leer su propia fila al cliente **activo** (`m.status = 'active'`); un dado de baja no puede ver si tiene el permiso dado. Por eso el botón sale en todo espacio dado de baja y, si no había permiso, la RPC responde `consent_not_granted` y se avisa. Si se quiere enseñar el botón solo cuando el permiso está vigente, la política debería incluir también `status = 'archived'` en su propia fila.

## Decisiones

### D-retirar-salud-1 · Botón en todo espacio dado de baja
- Sin poder leer la fila, mejor ofrecer retirar que esconder un derecho; la respuesta de la RPC aclara el caso sin permiso.

## Deuda

- Un cliente que **dejó** el espacio con `leave_coach` queda también como `archived`: entra en la misma lista.
