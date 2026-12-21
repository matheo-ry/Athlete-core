-- =====================================================================
-- Arreglos de la auditoría de las Fases 6 y 7 (base de datos).
--
-- 1. Purgar a un miembro dejaba su uuid en `tenant_invites.created_by` de
--    los pases que creó (contra D-fase6-16): ahora se vacía también.
--    Los pases (`invited_by`) se apagan como antes; los demás códigos que
--    creó (normales o de prueba) siguen activos y solo pierden el uuid.
-- 2. `client_fees_update` no exigía el flag `client_payments` como sí lo
--    hace `client_fees_insert`: con el flag apagado el dueño aún podía
--    desactivar o renombrar cuotas. Ahora lo exige (using y with check).
--
-- Solo se hace MÁS estricto; nada se relaja. La función se redefine desde
-- su última versión (20261207120000).
-- =====================================================================

create or replace function private.purge_member_data(p_tenant uuid, p_user uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Entrenos: sus ejercicios y series caen en cascada.
  delete from public.workouts
  where tenant_id = p_tenant and client_id = p_user;

  -- Sus rutinas asignadas: bloques, días, ejercicios, series, días
  -- faltados y regla del día saltado caen en cascada. Se borran también
  -- a mano para no depender de la cascada.
  delete from public.program_missed_days d
  using public.programs p
  where d.tenant_id = p_tenant and p.tenant_id = p_tenant
    and d.program_id = p.id and p.client_id = p_user;
  delete from public.program_missed_day_rules r
  using public.programs p
  where r.tenant_id = p_tenant and p.tenant_id = p_tenant
    and r.program_id = p.id and p.client_id = p_user;
  delete from public.programs
  where tenant_id = p_tenant and client_id = p_user;

  -- Datos de salud (D-126) y set-ups (D-122).
  delete from public.body_weights
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.body_measurements
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.health_consents
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.client_exercise_setups
  where tenant_id = p_tenant and client_id = p_user;

  -- Lo que ese usuario invitó (D-fase6-16): su pase deja de valer y nadie
  -- queda apuntado como invitado suyo. Los apuntes no llevan datos
  -- personales; se vacía quién invitó y también quién creó el pase
  -- (`created_by` guardaba el mismo uuid: el arreglo de la auditoría).
  update public.tenant_invites set is_active = false, invited_by = null, created_by = null
  where tenant_id = p_tenant and invited_by = p_user;
  -- Los códigos que creó para el negocio (normales o de prueba) siguen valiendo:
  -- solo se quita su uuid, sin tocar `is_active`.
  update public.tenant_invites set created_by = null
  where tenant_id = p_tenant and created_by = p_user;
  update public.tenant_members set invited_by = null
  where tenant_id = p_tenant and invited_by = p_user;

  -- Sus cuotas y su suscripción de cliente (D-fase6-16): el trigger de
  -- client_subscriptions deja la cancelación en la cola privada.
  delete from public.client_subscriptions
  where tenant_id = p_tenant and client_id = p_user;

  -- Por último, la pertenencia.
  delete from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user;
end;
$$;
revoke all on function private.purge_member_data(uuid, uuid) from public, anon, authenticated;

drop policy client_fees_update on public.client_fees;
create policy client_fees_update on public.client_fees for update to authenticated
  using (public.is_member(tenant_id, array['owner'])
         and exists (select 1 from public.tenant_effective_features f
                     where f.tenant_id = client_fees.tenant_id
                       and f.feature_key = 'client_payments' and f.enabled))
  with check (public.is_member(tenant_id, array['owner'])
              and exists (select 1 from public.tenant_effective_features f
                          where f.tenant_id = client_fees.tenant_id
                            and f.feature_key = 'client_payments' and f.enabled));
