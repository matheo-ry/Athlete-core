-- =====================================================================
-- Auditoría de ejercicios, clientes, billing y ajustes · parte 1 (cuenta y
-- consentimiento de salud)
--
-- 1. delete_my_account lanza `owner_has_active_subscription` si el dueño tiene
--    una suscripción `active` o `past_due` sin `cancel_at_period_end`: borrar el
--    negocio no cancela el cobro en el proveedor (D-aud2-1).
-- 2. Quien deja al coach (o es dado de baja) deja de compartir su salud con él,
--    sin borrar nada (D-aud2-2, corregida): has_health_consent, para el coach, exige
--    además que el cliente esté de alta (`status = 'active'`), y health_consents_read
--    tampoco le enseña un "consentimiento dado" de quien ya no está de alta. Los datos
--    se guardan por si vuelve (D-055; política de privacidad: retention.p2 y
--    rights.p2). Solo endurece.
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
-- 3. LEER CONSENTIMIENTOS (desde 20261207120000): el coach solo los de clientes de alta
--    Así no ve "consentimiento dado" de alguien cuyos datos ya no puede leer.
-- ---------------------------------------------------------------------
drop policy health_consents_read on public.health_consents;
-- ¿Es ese usuario un cliente de alta de ese negocio? Solo responde a quien ya puede
-- verlo (él mismo, el coach de ese negocio o la base de datos sin sesión): sirve a las
-- políticas, que no leen tenant_members directamente.
create function public.is_active_client(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.uid() is null
          or p_user = auth.uid()
          or public.is_member(p_tenant, array['owner','staff']))
     and exists (
       select 1 from public.tenant_members m
       where m.tenant_id = p_tenant and m.user_id = p_user
         and m.role = 'client' and m.status = 'active');
$$;
revoke all on function public.is_active_client(uuid, uuid) from public, anon;
grant execute on function public.is_active_client(uuid, uuid) to authenticated;

create policy health_consents_read on public.health_consents
  for select to authenticated
  using (
    (public.is_member(tenant_id, array['owner','staff'])
     and public.is_active_client(tenant_id, user_id))
    or (user_id = auth.uid() and public.is_active_client(tenant_id, user_id))
  );

revoke all on function public.delete_my_account()    from public, anon;
revoke all on function public.has_health_consent(uuid, uuid) from public, anon;
grant execute on function public.delete_my_account()    to authenticated;
grant execute on function public.has_health_consent(uuid, uuid) to authenticated;
