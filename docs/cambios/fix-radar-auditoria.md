# Auditoría de las Fases 6 y 7 · radar (PR B)

Fecha: 2026-12-21 · Rama `fix/radar-auditoria`

## Qué cambió

- **Entrenos viejos sin tope.** `fetchTrainedBefore` leía 500 filas: un cliente con años de historial las ocupaba y los demás inactivos no salían («más de 12 semanas» faltaba). Ahora lo hace la función nueva `public.clients_trained_before(p_tenant, p_before)` (migración `20261208120000`, `security invoker`, `search_path = ''`, con el RLS del coach): una fila por cliente y solo de quien ya no ha entrenado desde esa fecha (`group by … having max(performed_on) < …`, con `order by`): los inactivos, que con el plan Max (500 clientes) nunca pasan del tope de 1000 de la API. Sin `.in()` de clientes en la URL.
- **Lotes de 100 ids** (`IN_BATCH_SIZE`, `chunk`) en `useTrainingDaysByBlock` (`program_id`) y en los nombres de ejercicios (`id`): cientos de ids en un `.in()` pasaban del largo de la URL (414) con el plan Max.
- **Cambios de ejercicio** (28 días) por páginas con `fetchAllPages` y orden estable por `id`. Antes, con más de 1000 filas, se perdían clientes.
- **Nombres de ejercicios:** ahora se mira el error. Si falla, se registra con `logger.warn` y `errorName` (nunca el texto) y el aviso sale igual, con el nombre de respaldo traducido.
- **Flag `insights`:** el aviso «entrenó antes» es el `notTrained` de D-128 y **sigue saliendo con el flag apagado** (D-fase7-4: solo `lowCompliance` y `growingGaps` dependen del flag). La consulta se hace siempre.
- `database.types.ts` regenerado (función nueva).

## Decisiones (decididas por Claude por delegación)

- **D-aud-3.** Función de base de datos en vez de `limit 1` por cliente: una sola llamada, sin tope y sin ids en la URL. Solo lectura de lo que el coach ya podía leer; sin tablas ni columnas (D-fase7-5, con el permiso explícito de la tarea).
- **D-aud-4.** Lo que cae fuera de `clientIds` (por ejemplo clientes dados de baja) se descarta en el navegador.

## Tests

- pgTAP `42_clients_trained_before` (9): una fila por cliente, ignora entrenos sin cerrar y a quien ha vuelto a entrenar, aislamiento entre negocios, un cliente con entrenos viejos solo se ve a sí mismo y uno sin ellos no ve nada, `anon` no puede.
- Vitest: sin tope ni `.in()` de clientes; con el flag apagado el aviso sigue saliendo; más de 1000 cambios en dos páginas; error de nombres registrado y aviso con respaldo; lotes de 100. Comprobado con mutantes: sin los lotes fallan.

## Lo que debe saber el siguiente

- Staging necesita también esta migración (la 45).

## Deuda

- Si algún día un negocio pasa de 1000 clientes inactivos a la vez, la función habría que paginarla (hoy el plan Max llega a 500).
