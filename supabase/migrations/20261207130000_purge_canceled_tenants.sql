-- =====================================================================
-- Migración 37: borrar los negocios cancelados hace más de 90 días
-- (Fase 5, PR 5.17)
--
-- DECISIONES D-fase5-8 y P5-D7 (90 días; decidida por el orquestador por
-- delegación del propietario: docs/cambios/fase-5-decisiones-delegadas.md).
-- BORRA UN NEGOCIO ENTERO, y no se puede deshacer (D-148): este PR queda
-- ABIERTO sin fusionar hasta el OK escrito del propietario.
--
-- NO SE PROGRAMA con pg_cron: el aviso por email al dueño a los 60 días
-- todavía no existe, y borrar un negocio entero sin avisar no se puede
-- deshacer. Lo ejecuta el propietario a mano, cuando quiera:
--   select * from private.canceled_tenants_to_purge();      -- en seco
--   select * from private.purge_canceled_tenants();         -- en seco también
--   select * from private.purge_canceled_tenants(false, 1); -- borra de verdad, como mucho 1
--
-- FALLA CERRADO: sin fecha de cancelación, no se borra. Por defecto, en seco.
--
-- 1. tenants.canceled_at: desde cuándo está cancelado (trigger).
-- 2. private.canceled_tenants_to_purge(): qué se borraría (en seco).
-- 3. private.purge_canceled_tenants(): lo borra, con tope y sin deshacer.
-- 4. private.purged_tenants_log: que se borró (solo ids y fechas).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. DESDE CUÁNDO ESTÁ CANCELADO
--    Al pasar a 'canceled' se apunta; al salir de 'canceled' (vuelve a
--    pagar) se quita: otra cancelación empieza otros 90 días. Los que ya
--    estuvieran cancelados reciben hoy: 90 días completos desde ahora.
-- ---------------------------------------------------------------------
alter table public.tenants add column canceled_at timestamptz;

create function private.mark_tenant_canceled()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'canceled' and old.status <> 'canceled' then
    new.canceled_at := now();
  elsif new.status <> 'canceled' then
    new.canceled_at := null;
  end if;
  return new;
end;
$$;
revoke all on function private.mark_tenant_canceled() from public, anon, authenticated;
create trigger tenants_mark_canceled
  before update of status on public.tenants
  for each row execute function private.mark_tenant_canceled();

update public.tenants set canceled_at = now() where status = 'canceled' and canceled_at is null;


-- ---------------------------------------------------------------------
-- 4. REGISTRO (antes que las funciones que lo usan)
--    audit_log se va con el negocio (cae en cascada): este registro es lo
--    único que queda. Solo el id del negocio y fechas: sin nombre, sin
--    emails, sin datos de nadie.
-- ---------------------------------------------------------------------
create table private.purged_tenants_log (
  tenant_id    uuid primary key,
  canceled_at  timestamptz not null,
  purged_at    timestamptz not null default now()
);
alter table private.purged_tenants_log enable row level security;
revoke all on private.purged_tenants_log from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. QUÉ SE BORRARÍA
--    Cancelado desde hace más de 90 días, contando desde lo último de la
--    fecha de cancelación y el fin del periodo ya pagado. Sin fecha de
--    cancelación no sale (falla cerrado).
-- ---------------------------------------------------------------------
create function private.canceled_tenants_to_purge()
returns table (
  tenant_id     uuid,
  canceled_at   timestamptz,
  due_at        timestamptz,
  active_clients integer,
  all_members   integer
)
language sql stable security definer set search_path = '' as $$
  select t.id,
         t.canceled_at,
         greatest(t.canceled_at, s.current_period_end) + interval '90 days',
         (select count(*)::int from public.tenant_members m
          where m.tenant_id = t.id and m.role = 'client' and m.status = 'active'),
         (select count(*)::int from public.tenant_members m where m.tenant_id = t.id)
  from public.tenants t
  left join public.tenant_subscriptions s on s.tenant_id = t.id
  where t.status = 'canceled'
    and t.canceled_at is not null
    and greatest(t.canceled_at, s.current_period_end) + interval '90 days' < now()
  order by 3, 1;
$$;
revoke all on function private.canceled_tenants_to_purge() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. BORRAR
--    p_dry_run (por defecto true): solo dice qué borraría.
--    p_max: tope por llamada (por defecto 1): nunca un lote entero a la vez.
--    Con cada negocio: lo bloquea y vuelve a comprobar que sigue
--    cancelado y vencido; borra la fila de tenants y todo cae en cascada
--    (miembros, rutinas, entrenos, salud, marca, códigos, suscripción,
--    pruebas…). No toca: las cuentas de las personas (auth.users, también
--    las del dueño), sus datos en otros negocios ni los archivos de logo
--    en Storage (SQL no los puede borrar: se hace con la API de Storage).
--    Devuelve una fila por negocio, con lo que hizo.
-- ---------------------------------------------------------------------
create function private.purge_canceled_tenants(
  p_dry_run boolean default true,
  p_max     integer default 1
) returns table (tenant_id uuid, action text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_row record;
begin
  for v_row in
    select c.tenant_id as id, c.canceled_at
    from private.canceled_tenants_to_purge() c
    limit greatest(coalesce(p_max, 1), 0)
  loop
    if coalesce(p_dry_run, true) then
      tenant_id := v_row.id;
      action := 'would_delete';
      return next;
      continue;
    end if;

    -- Con el negocio bloqueado, otra vez la cuenta completa: si volvió a
    -- pagar o la fecha ya no vale, no se borra.
    perform 1 from public.tenants t where t.id = v_row.id for update;
    if not found or not exists (
      select 1 from private.canceled_tenants_to_purge() c where c.tenant_id = v_row.id
    ) then
      tenant_id := v_row.id;
      action := 'skipped';
      return next;
      continue;
    end if;

    insert into private.purged_tenants_log (tenant_id, canceled_at)
    values (v_row.id, v_row.canceled_at);
    delete from public.tenants t where t.id = v_row.id;
    tenant_id := v_row.id;
    action := 'deleted';
    return next;
  end loop;
end;
$$;
revoke all on function private.purge_canceled_tenants(boolean, integer) from public, anon, authenticated;
