# core/billing

Planes, plazas y dinero de cada tenant (Fase 5, `docs/cambios/fase-5-diseno.md`). Solo lógica pura: aquí no se llama a Supabase ni hay pantallas.

## Qué hay

- `money.ts`: importes en **céntimos enteros** más moneda ISO 4217 en mayúsculas (D-fase5-4). `moneySchema` para validar, `formatMoney` para mostrar con `Intl.NumberFormat` (sin decimales si son ,00) y `annualSavingCents` para el ahorro del plan anual, en enteros.
- `seats.ts`: `seatUsage` (usadas, libres, lleno, por encima del límite y cuántos sobran), `canAddClient` y `canReactivateClient`. Por encima del límite no se da de baja a nadie: solo se bloquea añadir y reactivar (D-fase5-10). La base de datos lo impone igualmente (`plan_full`).
- `billing-overview-schema.ts`: el esquema Zod de la respuesta de `get_billing_overview` (PR 5.1) y sus tipos (D-5.3-2).

## Qué falta

- La consulta a `get_billing_overview` y la pantalla "Plan y facturación" (5.9).
- El cobro con el proveedor de pagos y el portal de facturación (5.15 y 5.16, bloqueados).
