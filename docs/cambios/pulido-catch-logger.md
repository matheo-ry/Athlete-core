# Pulido — los `catch` que se tragaban el error ahora usan el logger

- **Fecha:** 2026-12-06
- **PR:** rama `fix/catch-con-logger`
- **Encargo:** lote de pulido, grupo producto (c).

## Qué cambió

- `SignOutButton`: si cerrar sesión falla, además de avisar al usuario, `logger.error('Could not sign out')`.
- `HealthDataSection`: si retirar el permiso lanza un error inesperado, `logger.error('Could not withdraw health consent')`.
- `useExerciseSetups`: los dos `catch` (cargar y subir) pasan a `logger.warn`; el comportamiento no cambia (se usa la copia del dispositivo / la cola reintenta).
- En el contexto del registro solo va el mensaje técnico del error, nunca datos personales.
- Tests: uno por cada caso (`SignOutButton.test.tsx`, `HealthConsent.test.tsx`, nuevo `useExerciseSetups.test.tsx`).

## Decisiones

### D-pulido-logger-1 · `warn` para los fallos recuperables, `error` para los que ve el usuario
- **Decisión:** `warn` en `useExerciseSetups` (hay plan B: copia local y cola); `error` cuando el usuario ve un aviso de fallo. `error` además llega a Sentry.
- **Por qué:** evitar ruido en Sentry por cortes de red normales en el móvil.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- `src/core/tenancy/HealthConsentPromptProvider.tsx` (`accept`) tiene el mismo `catch` mudo, pero `src/core/` es zona protegida y el encargo no lo incluía: queda para un PR que lo pida expresamente.
