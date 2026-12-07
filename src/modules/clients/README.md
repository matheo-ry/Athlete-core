# Módulo `clients`

- **Qué hace:** los clientes del coach (DECISIONES D-059). En `/coach/clients`: pestañas "Activos" y "Dados de baja", buscador por nombre, plazas del plan ("2 de 3 plazas") con aviso de plan lleno, y la tarjeta del código de invitación (verlo, copiarlo, compartir el enlace y, solo el dueño, regenerarlo).
- **El cliente no ve nada de este módulo:** no tiene pantallas de cliente.
- **Datos:** no tiene tablas propias. Usa `tenant_members`, `profiles`, `tenant_invites` y `tenants` a través de los hooks de `core/tenancy` (`useTenantMembers`, `useInviteCode`, `useRegenerateInviteCode`, `usePlanLimit`). La lista de miembros vive en `core/tenancy` para que ningún otro módulo tenga que depender de este (ARQUITECTURA §6). Por eso `api/` está vacía.
- **No se ve el email** de los clientes (D-059).
- **Flag:** `clients` (tipo core, activo para todos), añadido en la migración `20261114140000_clients_feature.sql`.
- **Ficha del cliente** (`/coach/clients/:clientId`, PR 1.11): nombre, fecha de alta, estado y, solo para el dueño, "Dar de baja" (con una confirmación que explica qué pasa) o "Reactivar" (con el plan lleno, lo dice). Lo hacen las funciones `archive_client` y `reactivate_client` de la base de datos, que comprueban el plan (D-055).
- **Borrar datos para siempre** (PR 4.4a, D-fase4-8): en la ficha de un cliente dado de baja, solo el dueño. Un diálogo lista lo que se borra y pide escribir `BORRAR` (`DELETE` en inglés); hasta entonces el botón está desactivado (`model/purge-confirm.ts`). Lo hace `purge_client_data`; al terminar se vuelve a la lista.
- **Pruebas gratuitas** (PR 5.7, D-5.7): `coach/TrialCodeCard.tsx` crea el código de prueba (7 a 10 días, no gasta plaza) y la lista marca «En prueba»; el coach puede ver «Cómo contactarme». Las plazas salen de `SeatsSummary`.
- **Estado:** completo. Las pestañas de la ficha (Rutina, Entrenos, Progreso) las aportan `programs`, `workouts` y `progress` por el manifest (`clientProfileTabs`, D-109).
