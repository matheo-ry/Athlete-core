# Barrido: pago atrasado y negocio cancelado

Fecha: 2026-12-21 · Rama `test/aislamiento-past-due-cancelado` · Zona protegida `supabase/` (solo un test).

## Qué cambió

`supabase/tests/52_inactive_client_sweep.test.sql` suma dos estados:

- **Negocio cancelado:** como el suspendido, C2 se queda sin acceso y con las mismas expectativas.
- **Pago atrasado** (`past_due` en el negocio y en la cuota, con el bloqueo por impago encendido): C2 conserva el acceso. Cada lectura, inserción, cambio, borrado y función tiene que dar lo mismo que con el cliente activo, y no tocar nada ajeno.

**No salió ninguna fuga.** Se comprobó que las caza metiendo políticas abiertas solo para esos estados en una copia.

## Cierra

La deuda que dejó `test-aislamiento-baja-y-pausa.md`.

## Deuda

- La referencia «activo» compara lo que hace cada función y su error, no el contenido de la respuesta.
