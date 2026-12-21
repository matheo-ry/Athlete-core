# Red de seguridad: cliente dado de baja o en pausa

Fecha: 2026-12-21 · Rama `test/aislamiento-baja-y-pausa` · Zona protegida `supabase/` (solo tests).

## Qué cambió

`supabase/tests/52_inactive_client_sweep.test.sql`: C2 en cuatro estados (dado de baja, prueba terminada, impago con bloqueo, negocio suspendido) ataca el negocio entero. Solo lee su fila de `tenant_members`, `health_consents`, `client_subscriptions`, `trial_usages` y `profiles`; no inserta, cambia ni borra nada, ni suyo ni ajeno; las funciones solo le dejan retirar su permiso de salud y, en pausa, dejar al coach.

**No salió ninguna fuga.**

## Un hueco del barrido, arreglado (49 y 51)

El `update` sin filtro usaba `set c = c`, que lee la columna: Postgres aplica entonces también la política de lectura y escondía una política de `update` demasiado abierta. Ahora los tres barridos ponen un valor fijo. Con la política abierta inyectada en una copia, los tres fallan; en la base real no sale nada.

## Lo que debe saber el siguiente

- Algo nuevo que un cliente sin acceso pueda leer o cambiar: va en `own_readable`, `own_changes` u `own_answers` con su motivo.
- Al escribir un ataque de `update`, no leas columnas: valor fijo.

## Deuda

- El cliente en `past_due` sigue con acceso y no se prueba como estado aparte; tampoco un negocio cancelado.
