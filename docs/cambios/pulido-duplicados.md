# Pulido — pulgadas y regla del código de invitación en un solo sitio

- **Fecha:** 2026-12-07
- **PR:** rama `fix/duplicados-pulgadas-codigo`
- **Encargo:** lote de pulido, grupo producto (f).

## Qué cambió

- `ClientHealthSummary` usa `formatLength` (que ya existía en `core/lib/units`) en vez de dividir entre 2,54 a mano: mismo formato que el resto de pantallas. Tests nuevos: el caso en español (`39,4 in`) es el que falla si se revierte; el de inglés es de caracterización (el cálculo anterior daba lo mismo).
- `app-links.ts` (enlaces `athletecore://join?code=…`) usa `parseInviteCodeParam` de `core/tenancy/invite-code` en vez de su propia expresión regular. Una sola regla: 6 a 10 letras y números, sin importar mayúsculas, espacios ni guiones. Efecto: un enlace con `k7m4-9xq2` ya vale igual que escribirlo en /join (también un código con espacio, `IRON%20LAB`, que antes se ignoraba; el código sigue validándose entero). Tests nuevos.

## Decisiones

### D-pulido-duplicados-1 · Importar solo el archivo puro
- **Decisión:** `core/native` importa `../tenancy/invite-code` (no el índice de `core/tenancy`).
- **Por qué:** es lógica pura sin React ni Supabase y evita una dependencia circular con el resto de tenancy.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

Ninguna.
