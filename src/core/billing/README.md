# core/billing

Planes, plazas y dinero de cada tenant (Fase 5, `docs/cambios/fase-5-diseno.md`). Lógica pura, más la consulta de `get_billing_overview` en `api/` y su hook. Las pantallas viven en `src/app/coach` (PR 5.9).

## Qué hay

- `money.ts`: importes en **céntimos enteros** más moneda ISO 4217 en mayúsculas (D-fase5-4). `moneySchema` para validar, `formatMoney` para mostrar con `Intl.NumberFormat` (sin decimales si son ,00) y `annualSavingCents` para el ahorro del plan anual, en enteros.
- `seats.ts`: `seatUsage` (usadas, libres, lleno, por encima del límite y cuántos sobran), `canAddClient` y `canReactivateClient`. Por encima del límite no se da de baja a nadie: solo se bloquea añadir y reactivar (D-fase5-10). La base de datos lo impone igualmente (`plan_full`).
- `billing-overview-schema.ts`: el esquema Zod de la respuesta de `get_billing_overview` (PR 5.1) y sus tipos (D-5.3-2).

- `api/billing-api.ts` y `useBillingOverview.ts`: `get_billing_overview` validado con el esquema; solo lo pide el dueño (PR 5.9).

- `client-fees-schema.ts`, `api/client-fees-api.ts` y `useClientFees.ts`: las cuotas mensuales que el coach cobra a sus clientes y el estado de pago de cada uno (`none`, `active`, `past_due`, `unpaid`; PR 6.8 y 6.9). El dueño las lee y las escribe por RLS y por `assign_client_fee`; el estado lo escribe el proveedor (6.14), nunca la app. Solo en la web (D-fase6-3).

## Qué falta

- El cobro con el proveedor de pagos y el portal de facturación (5.15 y 5.16, bloqueados).
