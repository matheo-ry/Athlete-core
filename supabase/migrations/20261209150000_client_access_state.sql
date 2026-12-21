-- =====================================================================
-- Auditoría · el acceso de un cliente a su negocio: activo, en pausa o ninguno
--
-- Los set-ups se escriben directamente en `client_exercise_setups` y, con el acceso en
-- pausa (negocio suspendido, prueba terminada, bloqueo por impago), el RLS rechaza la
-- escritura con 42501, igual que si el coach lo hubiera dado de baja: la app no puede
-- distinguirlos y descarta el set-up. `client_access_state` lo dice (D-aud3-1). Solo
-- responde sobre uno mismo y no concede nada: el RLS de las tablas sigue igual.
--   'active' → puede escribir;  'paused' → es cliente de alta pero el acceso está parado;
--   'none'   → no es cliente de alta de ese negocio.
-- =====================================================================
create function public.client_access_state(p_tenant uuid)
returns text
language sql stable security definer set search_path = '' as $$
  select case
    when public.is_member(p_tenant, array['client']) then 'active'
    when exists (select 1 from public.tenant_members m
                 where m.tenant_id = p_tenant and m.user_id = auth.uid()
                   and m.role = 'client' and m.status = 'active') then 'paused'
    else 'none'
  end;
$$;

revoke all on function public.client_access_state(uuid) from public, anon;
grant execute on function public.client_access_state(uuid) to authenticated;
