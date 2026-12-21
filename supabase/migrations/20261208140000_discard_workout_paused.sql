-- =====================================================================
-- discard_workout con el acceso en pausa (auditoría de flujos antiguos)
--
-- Igual que sync_workout (20261208130000): un cliente de alta cuyo acceso está
-- parado (negocio suspendido, prueba terminada, bloqueo por impago) recibe
-- `access_paused` y no `not_allowed`, para que la app deje el descarte pendiente
-- en lugar de apartarlo. No se descarta nada mientras dura la pausa y ningún
-- permiso se relaja. Un cliente dado de baja o ajeno sigue recibiendo `not_allowed`.
-- Redefine la función desde su única versión (20261116130000_sync_workout).
-- =====================================================================
create or replace function public.discard_workout(p_tenant uuid, p_workout uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_stored public.workouts;
begin
  if not public.is_member(p_tenant, array['client']) then
    if exists (select 1 from public.tenant_members m
               where m.tenant_id = p_tenant and m.user_id = auth.uid()
                 and m.role = 'client' and m.status = 'active') then
      raise exception 'access_paused';
    end if;
    raise exception 'not_allowed';
  end if;
  select * into v_stored from public.workouts where id = p_workout for update;
  if not found then
    return;
  end if;
  if v_stored.tenant_id <> p_tenant or v_stored.client_id <> auth.uid() then
    raise exception 'not_allowed';
  end if;
  if v_stored.closed_at is not null then
    raise exception 'workout_closed';
  end if;
  delete from public.workouts where id = p_workout;
end;
$$;

revoke all on function public.discard_workout(uuid, uuid) from public, anon;
grant execute on function public.discard_workout(uuid, uuid) to authenticated;
