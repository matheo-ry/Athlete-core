-- =====================================================================
-- Auditoría de ejercicios, clientes, billing y ajustes · parte 1 (cuenta y
-- consentimiento de salud)
--
-- 1. delete_my_account lanza `owner_has_active_subscription` si el dueño tiene
--    una suscripción `active` o `past_due` sin `cancel_at_period_end`: borrar el
--    negocio no cancela el cobro en el proveedor (D-aud2-1).
-- 2. leave_coach retira el consentimiento de salud de ese negocio y borra lo que
--    la retirada borra (peso, medidas y notas), igual que withdraw_health_consent;
--    y has_health_consent, para el coach, exige además que el cliente esté de alta
--    (`status = 'active'`): un cliente que se va, o al que dan de baja, deja de
--    compartir su peso y sus medidas (D-aud2-2). Solo endurece.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BORRAR MI CUENTA (desde la versión de 20261130140000_trials)
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_tenant uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  -- Primero, sus negocios: es la misma fila que bloquea
  -- join_tenant_with_code antes de dar de alta a un cliente.
  perform 1
  from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner')
  order by t.id
  for update;

  -- Después, sus pertenencias y las de los clientes de sus negocios.
  perform 1
  from public.tenant_members m
  where m.user_id = v_user
     or m.tenant_id in (select o.tenant_id from public.tenant_members o
                        where o.user_id = v_user and o.role = 'owner')
  for update;

  if exists (
    select 1
    from public.tenant_members o
    join public.tenant_members c on c.tenant_id = o.tenant_id
    where o.user_id = v_user and o.role = 'owner'
      and c.role = 'client' and c.status = 'active'
      and (c.trial_ends_at is null or c.trial_ends_at > now())
  ) then
    raise exception 'owner_has_active_clients';
  end if;

  -- Una suscripción de pago viva seguiría cobrando al dueño tras borrar el negocio:
  -- primero hay que cancelarla (D-aud2-1). Una ya cancelada para el fin del periodo
  -- (cancel_at_period_end) no cobra más y no bloquea.
  if exists (
    select 1
    from public.tenant_members o
    join public.tenant_subscriptions s on s.tenant_id = o.tenant_id
    where o.user_id = v_user and o.role = 'owner'
      and s.status in ('active', 'past_due') and not s.cancel_at_period_end
  ) then
    raise exception 'owner_has_active_subscription';
  end if;

  delete from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner');

  for v_tenant in
    select m.tenant_id from public.tenant_members m where m.user_id = v_user
  loop
    perform private.purge_member_data(v_tenant, v_user);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, null, 'member.account_deleted', '{}'::jsonb);
  end loop;

  update public.audit_log
  set actor_id = null
  where actor_id = v_user;
  update public.audit_log
  set meta = meta - 'user_id'
  where meta ->> 'user_id' = v_user::text;

  -- La clave es la de private.invite_attempt_key / join_tenant_with_code.
  delete from private.rate_limit_hits where key = 'user:' || v_user::text;

  delete from public.profiles where user_id = v_user;

  delete from auth.users where id = v_user;
end;
$$;


-- ---------------------------------------------------------------------
-- 2. ¿TIENE CONSENTIMIENTO DE SALUD? (desde 20261130100000)
--    Para el coach, además, el cliente tiene que estar de alta.
-- ---------------------------------------------------------------------
create or replace function public.has_health_consent(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.uid() is null
          or p_user = auth.uid()
          or (public.is_member(p_tenant, array['owner','staff'])
              and exists (
                select 1 from public.tenant_members m
                where m.tenant_id = p_tenant and m.user_id = p_user
                  and m.role = 'client' and m.status = 'active')))
     and exists (
       select 1 from public.health_consents c
       where c.tenant_id = p_tenant and c.user_id = p_user and c.withdrawn_at is null
     );
$$;


-- ---------------------------------------------------------------------
-- 3. DEJAR A UN COACH (desde 20261129100000): retira el consentimiento de salud
-- ---------------------------------------------------------------------
create or replace function public.leave_coach(p_tenant_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_role   text;
  v_status text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select role, status into v_role, v_status
  from public.tenant_members
  where tenant_id = p_tenant_id and user_id = v_user
  for update;

  if found and v_role = 'owner' then
    raise exception 'owner_cannot_leave';
  end if;
  if not found or v_role <> 'client' or v_status <> 'active' then
    raise exception 'not_found';
  end if;

  update public.tenant_members
  set status = 'archived'
  where tenant_id = p_tenant_id and user_id = v_user;

  -- Lo mismo que retirar el consentimiento a mano: ya no se comparte nada de salud.
  update public.health_consents set withdrawn_at = now()
  where tenant_id = p_tenant_id and user_id = v_user and withdrawn_at is null;
  if found then
    delete from public.body_weights      where tenant_id = p_tenant_id and user_id = v_user;
    delete from public.body_measurements where tenant_id = p_tenant_id and user_id = v_user;
    update public.workout_exercises e set day_note = null
    from public.workouts w
    where e.tenant_id = p_tenant_id and w.tenant_id = p_tenant_id and w.id = e.workout_id
      and w.client_id = v_user and e.day_note is not null;
    update public.workouts set note = null
    where tenant_id = p_tenant_id and client_id = v_user and note is not null;
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (p_tenant_id, v_user, 'health_consent.withdrawn', jsonb_build_object('user_id', v_user));
  end if;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant_id, v_user, 'member.left', jsonb_build_object('user_id', v_user));
end;
$$;

revoke all on function public.delete_my_account()    from public, anon;
revoke all on function public.has_health_consent(uuid, uuid) from public, anon;
revoke all on function public.leave_coach(uuid)      from public, anon;
grant execute on function public.delete_my_account()    to authenticated;
grant execute on function public.has_health_consent(uuid, uuid) to authenticated;
grant execute on function public.leave_coach(uuid)      to authenticated;
