# Auditoría de las Fases 6 y 7 · radar (PR B)

Fecha: 2026-12-21 · Rama `fix/radar-auditoria`

## Qué cambió

- **Entrenos viejos sin tope.** `fetchTrainedBefore` leía 500 filas: un cliente con años de historial las ocupaba y los demás inactivos no salían («más de 12 semanas» faltaba). Ahora lo hace la función nueva `public.clients_trained_before(p_tenant, p_before)` (migración `20261208120000`, `security invoker`, `search_path = ''`, con el RLS del coach): una fila por cliente. Sin `.in()` de clientes en la URL.
- **Lotes de 100 ids** (`IN_BATCH_SIZE`, `chunk`) en `useTrainingDaysByBlock` (`program_id`) y en los nombres de ejercicios (`id`): cientos de ids en un `.in()` pasaban del largo de la URL (414) con el plan Max.
- **Cambios de ejercicio** (28 días) por páginas con `fetchAllPages` y orden estable por `id`. Antes, con más de 1000 filas, se perdían clientes.
- **Nombres de ejercicios:** ahora se mira el error. Si falla, se registra con `logger.warn` y `errorName` (nunca el texto) y el aviso sale igual, con el nombre de respaldo traducido.
- **Flag `insights`:** el aviso «entrenó antes» y su consulta solo existen con el flag encendido (D-fase7-4). `useWorkoutAlerts` lo lee y lo pone en la clave de caché.
- `database.types.ts` regenerado (función nueva).

## Decisiones (decididas por Claude por delegación)

- **D-aud-3.** Función de base de datos en vez de `limit 1` por cliente: una sola llamada, sin tope y sin ids en la URL. Solo lectura de lo que el coach ya podía leer; sin tablas ni columnas (D-fase7-5, con el permiso explícito de la tarea).
- **D-aud-4.** Lo que cae fuera de `clientIds` (por ejemplo clientes dados de baja) se descarta en el navegador.

## Tests

- pgTAP `42_clients_trained_before` (8): una fila por cliente, ignora entrenos sin cerrar y recientes, aislamiento entre negocios, un cliente solo se ve a sí mismo, `anon` no puede.
- Vitest: sin tope ni `.in()` de clientes; flag apagado sin consulta; más de 1000 cambios en dos páginas; error de nombres registrado y aviso con respaldo; lotes de 100. Comprobado con mutantes: sin el flag y sin lotes fallan.

## Lo que debe saber el siguiente

- Staging necesita también esta migración (la 45 si se fusiona después de la de la PR A).

## Deuda

- El hallazgo sigue abierto si el negocio tiene miles de clientes: la función los devuelve todos (una fila por cliente, tope de la API de 1000).
