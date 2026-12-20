# Refactor — repartir `membership.ts`

- **Fecha:** 2026-12-20
- **Encargo:** estructura (`src/core` es zona protegida; el propietario autorizó terminar todo). Solo reparto: **no cambia el comportamiento**.

## Qué cambió

`src/core/tenancy/membership.ts` (270 líneas) se reparte en:

| Archivo | Contenido |
|---|---|
| `membership-types.ts` | `Membership`, estados de espacio, de pago y del negocio, `isTenantInactive`. |
| `membership-parse.ts` | El esquema Zod de `my_spaces` y `parseMemberships`. |
| `tenancy-source-types.ts` | `TenancySource` y los tipos de resultado (`MemberActionResult`, `SaveLogoResult`, `BrandInput`…). |
| `membership.ts` | Las reglas de acceso (`activeMemberships`, `pickActiveMembership`, `homePathFor`…) y la reexportación de todo lo anterior. |

Ningún import cambia; `membership.test.ts` queda intacto.

## Decisiones

### D-refactor-membership-1 · Reexportar desde `membership.ts`
- **Decisión:** el archivo original sigue siendo la puerta de entrada.
- **Por qué:** mismo criterio que en `exercise-history` (D-refactor-historial-ejercicio-1).
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Apuntar los importadores a los archivos nuevos y quitar la reexportación cuando convenga.
