# Resumen de #268 a #271

Fecha: 2026-12-21 · Rama `docs/lote-268-271`

## Qué cambió

Solo documentación (D-153). `CONTEXTO.md` y `docs/ESTADO.md` amplían la entrada de la auditoría con #268 a #271: la guía de staging en un único procedimiento y los barridos de aislamiento entre clientes del mismo negocio y con cliente de baja o en pausa (prueba terminada, impago, pago atrasado, negocio suspendido o cancelado). Se anota el hueco corregido en los barridos: `set c = c` lee la columna y la política de lectura tapaba una de `update` demasiado abierta. Sale de la deuda viva el aislamiento entre clientes.

## Cifras (con `ls` en `main` tras #271)

52 migraciones (sin cambios; staging en la 22) y 52 archivos pgTAP; también al día en `staging-al-dia.md`.

## Deuda

La de la lista de ESTADO («De la auditoría de flujos antiguos»).
