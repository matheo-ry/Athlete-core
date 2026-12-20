# Refactor — repartir `supabase-tenancy-source.ts` por temas

- **Fecha:** 2026-12-20
- **PR:** rama `refactor/supabase-tenancy-source`
- **Encargo:** estructura (`src/core` es zona protegida: el propietario autorizó terminar todo). Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`createSupabaseTenancySource` (368 líneas, 25 métodos) se reparte en `src/core/tenancy/api/`:

| Archivo | Contenido |
|---|---|
| `tenancy-invites.ts` | `listMemberships`, `previewInvite`, `joinWithCode`, `getInviteCode`, `regenerateInviteCode`, `createBusiness` |
| `tenancy-members.ts` | `listMembers`, `getPlanLimit`, `archiveClient`, `leaveCoach`, `purgeClient`, `reactivateClient` |
| `tenancy-brand.ts` | `getSettings`, `saveSettings`, `updateBrand`, `saveLogo`, `removeLogo`, `deleteLogoFile` |
| `tenancy-failures.ts` | Los traductores de errores: `failureStatus`, `storageFailure`, `memberActionFailure`, `leaveCoachFailure`, `purgeClientFailure`. |
| `supabase-tenancy-source.ts` | Junta las tres factorías con `...` y conserva las funciones sueltas de consentimiento, prueba y contacto. |

Cada factoría se llama sin argumentos: los métodos siguen pidiendo `getSupabaseClient()` en el momento de usarse (como antes), así que no se captura el cliente al crear el servicio y el orden de inicialización no cambia. Cada factoría devuelve `Pick<TenancySource, …>`: si algún método quedara sin tema, no compilaría. Los tests existentes quedan intactos.

Además, `sentry.ts` junta sus dos imports de `./logger` en uno (limpieza que pidió la revisión del PR 207).

## Decisiones

### D-refactor-tenancy-1 · Sin `client` por argumento
- **Decisión:** a diferencia del refactor de auth, aquí las factorías no reciben el cliente.
- **Por qué:** el código original llama a `getSupabaseClient()` dentro de cada método; pasarlo por argumento cambiaría cuándo se pide.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- `saveLogo` y `saveSettings` siguen siendo métodos largos (dos pasos de red cada uno); cada uno tiene una sola razón de cambiar.
