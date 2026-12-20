# Refactor — repartir `fake-tenancy-source.ts`

- **Fecha:** 2026-12-21
- **Encargo:** estructura de los dobles de test. Solo reparto: **no cambia el comportamiento** y no se toca ningún test.

## Qué cambió

`src/test/fake-tenancy-source.ts` (633 líneas) se reparte en:

| Archivo | Contenido |
|---|---|
| `fake-tenancy-data.ts` | Datos inventados: `TEST_TENANTS`, `FAKE_MEMBERSHIPS`, `FAKE_NAMES`, planes, `member`, `randomCode`, `userIdFor`. |
| `fake-health-consent.ts` | El consentimiento de salud falso (D-126, D-140): su estado es solo suyo (consentimientos, contadores y fallo programado). |
| `fake-tenancy-source.ts` | La fábrica `createFakeTenancySource` y la reexportación de los datos (ningún import cambia). |

## Decisiones

### D-refactor-fake-tenancy-1 · No partir más la fábrica
- **Decisión:** invitaciones, miembros, marca y pruebas siguen juntas en la fábrica (~500 líneas).
- **Por qué:** comparten estado (`store`, `tenants`, `codes`, `trialEnds`, `applyTenant`); partirlas obligaría a pasar ese estado a mano y a cambiar el orden en que se crea, con riesgo para los 51 archivos de test que lo usan.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Si la fábrica crece, extraer un objeto de estado compartido (`createFakeTenancyState`) y repartir los métodos por tema.
