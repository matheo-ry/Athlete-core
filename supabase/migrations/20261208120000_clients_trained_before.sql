-- =====================================================================
-- Radar de abandono: quién entrenó antes de una fecha (auditoría 6-7).
--
-- El radar leía los entrenos viejos con un tope de 500 filas: un cliente
-- con años de historial las ocupaba todas y los demás inactivos no salían.
-- Esta función devuelve UNA fila por cliente, sin tope de filas y sin pasar
-- listas de ids por la URL.
--
-- `security invoker`: pasa por el RLS de `workouts`, así que el coach ve
-- solo a sus clientes y un cliente solo a sí mismo. Sin datos nuevos, sin
-- tablas ni columnas: solo lectura de lo que el coach ya puede leer.
-- =====================================================================

create function public.clients_trained_before(p_tenant uuid, p_before date)
returns setof uuid
language sql stable security invoker set search_path = '' as $$
  select w.client_id
  from public.workouts w
  where w.tenant_id = p_tenant
    and w.closed_at is not null
  group by w.client_id
  having max(w.performed_on) < p_before
  order by w.client_id;
$$;
revoke all on function public.clients_trained_before(uuid, date) from public, anon;
grant execute on function public.clients_trained_before(uuid, date) to authenticated;
