-- =====================================================================
-- Migración 36: deuda del borrado de pruebas (PR 5.5, revisión)
--
-- 1. Encender o apagar a mano con UPDATE también pone o quita enabled_at
--    (antes solo lo hacía set_trial_purge): sin fecha de encendido no se
--    borra nada, así que un UPDATE a secas dejaba el borrado encendido
--    pero parado, o con una fecha vieja.
-- 2. purge_expired_trials bloquea el negocio con FOR NO KEY UPDATE en vez
--    de FOR UPDATE: sigue esperando a unirse con código y a borrar la
--    cuenta (que usan FOR UPDATE), pero ya no choca con dar de baja o dejar
--    a un coach, que solo toman FOR KEY SHARE al cambiar la fila del
--    miembro. Evita el interbloqueo entre las dos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. LA FECHA DE ENCENDIDO SIGUE AL INTERRUPTOR
--    Apagado: sin fecha. Encendido ahora (nuevo o antes apagado): hoy.
--    Ya encendido: se conserva la que había (o la que se ponga a mano).
-- ---------------------------------------------------------------------
create function private.sync_trial_purge_enabled_at()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.is_enabled then
    new.enabled_at := null;
  elsif tg_op = 'INSERT' or not old.is_enabled then
    new.enabled_at := now();
  else
    new.enabled_at := coalesce(new.enabled_at, old.enabled_at, now());
  end if;
  return new;
end;
$$;
revoke all on function private.sync_trial_purge_enabled_at() from public, anon, authenticated;

create trigger trial_purge_settings_sync_enabled_at
  before insert or update of is_enabled, enabled_at on private.trial_purge_settings
  for each row execute function private.sync_trial_purge_enabled_at();

-- Lo que ya hubiera encendido sin fecha, la recibe ahora (desde hoy: 7 días de plazo).
update private.trial_purge_settings set is_enabled = is_enabled where is_enabled;


-- ---------------------------------------------------------------------
-- 2. EL BORRADO, SIN INTERBLOQUEO
--    Igual que en la migración 32, salvo el bloqueo del negocio.
-- ---------------------------------------------------------------------
create or replace function private.purge_expired_trials()
returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_row   record;
  v_count integer := 0;
begin
  if not coalesce((select s.is_enabled from private.trial_purge_settings s), false) then
    return 0;
  end if;

  for v_row in
    select m.tenant_id, m.user_id
    from public.tenant_members m
    where m.role = 'client' and m.status = 'active'
      and m.trial_ends_at < now() - interval '7 days'
    order by m.tenant_id, m.user_id
  loop
    -- Sigue esperando a unirse con código y a borrar la cuenta (FOR UPDATE),
    -- pero no a dar de baja ni a dejar al coach (solo FOR KEY SHARE).
    perform 1 from public.tenants t where t.id = v_row.tenant_id for no key update;
    perform 1 from public.tenant_members m
    where m.tenant_id = v_row.tenant_id and m.user_id = v_row.user_id
    for update;

    -- Con las filas bloqueadas, la cuenta completa. null no es "menor".
    if not coalesce(private.trial_purge_due(v_row.tenant_id, v_row.user_id) < now(), false) then
      continue;
    end if;

    perform private.purge_member_data(v_row.tenant_id, v_row.user_id);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_row.tenant_id, null, 'member.trial_purged',
            jsonb_build_object('user_id', v_row.user_id));
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
revoke all on function private.purge_expired_trials() from public, anon, authenticated;
