-- =====================================================================
-- Migración 27: arreglos de seguridad al borrar la cuenta (revisión de
-- la Fase 4, rama fix/seguridad-borrar-cuenta)
--
-- 1. delete_my_account:
--    a) borra las filas de límite de intentos con la clave real
--       ('user:' || uuid, la de join_tenant_with_code); antes buscaba el
--       uuid a secas y nunca borraba nada.
--    b) bloquea antes las filas de sus negocios en `tenants`.
--       join_tenant_with_code ya bloquea esa fila con `for update` antes
--       de dar de alta: así un cliente que se une a la vez o espera y
--       falla, o entra antes y la comprobación lo ve y para el borrado.
-- 2. has_health_consent: ya no responde por cualquiera. Solo por uno
--    mismo o, si eres owner/staff de ese negocio, por sus miembros.
--    Sin sesión (auth.uid() nulo: migraciones, seed, servidor) responde
--    como antes; anon no tiene permiso de ejecución.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BORRAR MI CUENTA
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
  ) then
    raise exception 'owner_has_active_clients';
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
-- 2. ¿TIENE CONSENTIMIENTO DE SALUD? Solo para quien puede saberlo.
-- ---------------------------------------------------------------------
create or replace function public.has_health_consent(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.uid() is null
          or p_user = auth.uid()
          or public.is_member(p_tenant, array['owner','staff']))
     and exists (
       select 1 from public.health_consents c
       where c.tenant_id = p_tenant and c.user_id = p_user and c.withdrawn_at is null
     );
$$;
