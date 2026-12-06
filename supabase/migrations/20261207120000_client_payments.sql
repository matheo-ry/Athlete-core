-- =====================================================================
-- Migración 39: cuotas de los clientes y estado de pago
-- (Fase 6, PR 6.8, CRÍTICO D-148: no se fusiona sin el OK P6-3)
--
-- DECISIONES D-fase5-4, D-fase5-7 y D-fase6-2, 5, 11, 12, 16, 17 y 18.
-- Todo nace APAGADO: flag `client_payments` (release; sin tenant_features
-- no vale para nadie) y ajuste del negocio `client_payments_block_unpaid`.
-- Sin proveedor, cuentas ni cobros: el 6.14 conectará las cuentas y llamará
-- a private.apply_client_payment_change; aquí solo se prueba con datos
-- inventados. El coach cobra en SU cuenta del proveedor (D-fase6-11): el
-- negocio de un aviso se deduce de la cuenta conectada, nunca de metadatos.
--
-- 1. Flag y ajuste "bloquear si no paga" (columna propia, D-fase6-18).
-- 2. private.connected_accounts: la cuenta conectada de cada negocio.
-- 3. client_fees (cuotas, solo mensuales) y client_subscriptions (el
--    estado de pago de cada cliente: none, active, past_due, unpaid).
-- 4. private.apply_client_payment_change (idempotente, con event_at).
-- 5. is_member: un cliente con la cuota impagada (unpaid) no entra, solo
--    con flag y ajuste encendidos y con cuota definida.
-- 6. my_spaces y get_my_client_payment: su estado, sin pasar por is_member.
-- 7. assign_client_fee.
-- 8. Cola privada "cancelar en el proveedor" (sin datos personales) al dar
--    de baja, salir, purgar o borrar la cuenta (D-fase6-16).
-- 9. purge_member_data y export_my_data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FLAG Y AJUSTE
-- ---------------------------------------------------------------------
insert into public.features (key, kind, description, sunset_at) values
  ('client_payments', 'release',
   'Cuotas de los clientes y estado de pago (Fase 6). Apagado hasta el OK del propietario (P6-3).',
   '2027-12-31');

alter table public.tenants
  add column client_payments_block_unpaid boolean not null default false;
grant update (client_payments_block_unpaid) on public.tenants to authenticated;

create function private.client_payments_enabled(p_tenant uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenant_effective_features f
    where f.tenant_id = p_tenant and f.feature_key = 'client_payments' and f.enabled
  );
$$;
revoke all on function private.client_payments_enabled(uuid) from public, anon, authenticated;

-- ¿Bloquea ahora este negocio a quien no paga? Flag Y ajuste.
create function private.client_block_active(p_tenant uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select private.client_payments_enabled(p_tenant)
     and coalesce((select t.client_payments_block_unpaid from public.tenants t where t.id = p_tenant), false);
$$;
revoke all on function private.client_block_active(uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. CUENTA CONECTADA DE CADA NEGOCIO (esquema private)
--    El dueño no la escribe: la pondrá el 6.14 al conectarla.
-- ---------------------------------------------------------------------
create table private.connected_accounts (
  tenant_id   uuid primary key references public.tenants(id) on delete cascade,
  provider    text not null check (char_length(provider) <= 40),
  account_id  text not null unique check (char_length(account_id) between 1 and 200),
  created_at  timestamptz not null default now()
);
alter table private.connected_accounts enable row level security;
revoke all on private.connected_accounts from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. CUOTAS Y ESTADO DE PAGO (tablas de negocio, AGENTS §5)
--    Solo cuota mensual (D-fase6-11). Importes en céntimos con su moneda.
-- ---------------------------------------------------------------------
create table public.client_fees (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  amount_cents  integer not null check (amount_cents > 0),
  currency      char(3) not null check (currency ~ '^[A-Z]{3}$'),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (tenant_id, id)
);
create index client_fees_tenant_idx on public.client_fees (tenant_id, is_active);

create table public.client_subscriptions (
  tenant_id                 uuid not null,
  client_id                 uuid not null,
  fee_id                    uuid,
  status                    text not null default 'none'
                            check (status in ('none', 'active', 'past_due', 'unpaid')),
  current_period_end        timestamptz,
  provider_account_id       text check (char_length(provider_account_id) <= 200),
  provider_customer_id      text check (char_length(provider_customer_id) <= 200),
  provider_subscription_id  text check (char_length(provider_subscription_id) <= 200),
  last_event_at             timestamptz,
  updated_at                timestamptz not null default now(),
  -- Una suscripción del proveedor siempre dice en qué cuenta conectada está.
  check (provider_subscription_id is null or provider_account_id is not null),
  primary key (tenant_id, client_id),
  foreign key (tenant_id, client_id)
    references public.tenant_members (tenant_id, user_id) on delete cascade,
  foreign key (tenant_id, fee_id)
    references public.client_fees (tenant_id, id)
);
create unique index client_subscriptions_provider_uniq
  on public.client_subscriptions (provider_account_id, provider_subscription_id)
  where provider_subscription_id is not null;
create index client_subscriptions_client_idx on public.client_subscriptions (client_id);

create trigger client_subscriptions_set_updated_at
  before update on public.client_subscriptions
  for each row execute function public.set_updated_at();

revoke all on public.client_fees, public.client_subscriptions from anon, authenticated;
grant select on public.client_fees, public.client_subscriptions to authenticated;
grant insert (tenant_id, name, amount_cents, currency) on public.client_fees to authenticated;
grant update (name, is_active) on public.client_fees to authenticated;
alter table public.client_fees          enable row level security;
alter table public.client_subscriptions enable row level security;

-- El coach (dueño y staff) lee las cuotas; solo el dueño las crea, y con
-- el flag encendido en la base de datos (D-fase6-2). Una cuota no se
-- edita de importe: se desactiva y se crea otra.
create policy client_fees_read on public.client_fees for select to authenticated
  using (public.is_member(tenant_id, array['owner', 'staff']));
create policy client_fees_insert on public.client_fees for insert to authenticated
  with check (public.is_member(tenant_id, array['owner'])
              and exists (select 1 from public.tenant_effective_features f
                          where f.tenant_id = client_fees.tenant_id
                            and f.feature_key = 'client_payments' and f.enabled));
create policy client_fees_update on public.client_fees for update to authenticated
  using (public.is_member(tenant_id, array['owner']))
  with check (public.is_member(tenant_id, array['owner']));

-- Cada cliente lee solo lo suyo, SIN pasar por is_member (un bloqueado
-- tiene que poder ver por qué); el coach lee las de su negocio. Nadie
-- escribe desde la app: solo assign_client_fee y private.apply_*.
create policy client_subscriptions_read on public.client_subscriptions for select to authenticated
  using (client_id = auth.uid() or public.is_member(tenant_id, array['owner', 'staff']));


-- ---------------------------------------------------------------------
-- 4. APLICAR UN AVISO DE PAGO DE UN CLIENTE (la llamará el 6.14)
--    El negocio sale de la CUENTA CONECTADA, nunca de los metadatos del
--    aviso (el coach controla su cuenta, D-fase6-12). Solo toca clientes
--    de ese negocio. Estados: none, active, past_due, unpaid.
--    Resultado: 'applied', 'duplicate', 'stale', 'unknown_account',
--    'unknown_subscription'. Error: 'invalid_status'.
-- ---------------------------------------------------------------------
create table private.client_payment_events (
  event_id     text primary key check (char_length(event_id) between 1 and 200),
  account_id   text not null,
  outcome      text not null,
  recorded_at  timestamptz not null default now()
);
alter table private.client_payment_events enable row level security;
revoke all on private.client_payment_events from public, anon, authenticated;

create function private.apply_client_payment_change(
  p_event_id             text,
  p_account_id           text,
  p_subscription_id      text,
  p_customer_id          text,
  p_status               text,
  p_current_period_end   timestamptz,
  p_event_at             timestamptz default now()
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tenant uuid;
  v_sub    public.client_subscriptions%rowtype;
begin
  if p_status is null or p_status not in ('none', 'active', 'past_due', 'unpaid') then
    raise exception 'invalid_status';
  end if;

  select c.tenant_id into v_tenant
  from private.connected_accounts c where c.account_id = p_account_id;
  if v_tenant is null then
    return 'unknown_account';
  end if;

  select * into v_sub
  from public.client_subscriptions s
  where s.tenant_id = v_tenant and s.provider_subscription_id = p_subscription_id
  for update;
  if not found then
    return 'unknown_subscription';
  end if;

  insert into private.client_payment_events (event_id, account_id, outcome)
  values (p_event_id, p_account_id, 'processing')
  on conflict (event_id) do nothing;
  if not found then
    return 'duplicate';
  end if;

  if v_sub.last_event_at is not null and coalesce(p_event_at, now()) < v_sub.last_event_at then
    update private.client_payment_events set outcome = 'stale' where event_id = p_event_id;
    return 'stale';
  end if;

  update public.client_subscriptions set
    status               = p_status,
    current_period_end   = p_current_period_end,
    provider_customer_id = coalesce(p_customer_id, v_sub.provider_customer_id),
    last_event_at        = coalesce(p_event_at, now())
  where tenant_id = v_sub.tenant_id and client_id = v_sub.client_id;

  update private.client_payment_events set outcome = 'applied' where event_id = p_event_id;
  return 'applied';
end;
$$;
revoke all on function private.apply_client_payment_change(
  text, text, text, text, text, timestamptz, timestamptz
) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. IS_MEMBER (D-fase6-12): igual que en la migración 30, más: un cliente
--    con la cuota impagada (unpaid) no cuenta, solo si el negocio tiene el
--    flag Y el ajuste encendidos. past_due y quien no tiene cuota no se
--    bloquean. Solo QUITA acceso. Misma firma y mismos permisos.
-- ---------------------------------------------------------------------
-- ¿Está este cliente bloqueado ahora por no pagar? Una sola condición para
-- is_member y para los pases de amigo (D-6.8-5): flag Y ajuste Y 'unpaid' con cuota.
create function private.client_blocked_by_payment(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.client_subscriptions s
    where s.tenant_id = p_tenant and s.client_id = p_user
      and s.status = 'unpaid' and s.fee_id is not null
      and private.client_block_active(p_tenant)
  );
$$;
revoke all on function private.client_blocked_by_payment(uuid, uuid) from public, anon, authenticated;

-- Redefinida desde su última versión (6.5): quien invita no puede estar bloqueado
-- por no pagar, ni para crear un pase ni para que el que ya existe se canjee.
create or replace function private.friend_pass_inviter_ok(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenant_members m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = p_user
      and m.role = 'client' and m.status = 'active'
      and m.trial_ends_at is null
      and t.status in ('active', 'past_due')
  ) and not private.client_blocked_by_payment(p_tenant, p_user);
$$;
revoke all on function private.friend_pass_inviter_ok(uuid, uuid) from public, anon, authenticated;

-- Cada cliente ACTIVO lee su PROPIA fila de consentimiento sin pasar por is_member: un
-- bloqueado por impago (o con la prueba terminada o el negocio en pausa) tiene que
-- ver que lo tiene dado y poder retirarlo (RGPD art. 7.3). Cambio de PERMISOS
-- (RLS): entra en el OK de P6-3. El coach sigue leyéndolos como antes.
drop policy health_consents_read on public.health_consents;
create policy health_consents_read on public.health_consents
  for select to authenticated
  using (
    public.is_member(tenant_id, array['owner','staff'])
    or (user_id = auth.uid() and exists (
          select 1 from public.tenant_members m
          where m.tenant_id = health_consents.tenant_id and m.user_id = auth.uid()
            and m.role = 'client' and m.status = 'active'))
  );

create or replace function public.is_member(
  p_tenant uuid,
  p_roles  text[] default array['owner','staff','client']
) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenant_members m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant
      and m.user_id   = auth.uid()
      and m.status    = 'active'
      and m.role      = any (p_roles)
      and (m.role = 'owner' or t.status in ('active', 'past_due'))
      and (m.trial_ends_at is null or m.trial_ends_at > now())
      and (m.role <> 'client' or not private.client_blocked_by_payment(m.tenant_id, m.user_id))
  );
$$;


-- ---------------------------------------------------------------------
-- 6. SU PROPIO ESTADO (D-fase6-17), SIN is_member: un bloqueado lo lee.
--    my_spaces: igual que en la migración 30, más payment_status y
--    access_blocked (solo de los activos). get_my_client_payment: la cuota
--    y el estado de la propia persona en un negocio.
-- ---------------------------------------------------------------------
drop function public.my_spaces();

create function public.my_spaces()
returns table (
  tenant_id       uuid,
  role            text,
  status          text,
  joined_at       timestamptz,
  tenant_name     text,
  branding        jsonb,
  tenant_status   text,
  trial_ends_at   timestamptz,
  payment_status  text,
  access_blocked  boolean
)
language sql stable security definer set search_path = '' as $$
  select
    m.tenant_id,
    m.role,
    m.status,
    m.created_at,
    t.name,
    case when m.status = 'active' then t.branding end,
    case when m.status = 'active' then t.status end,
    case when m.status = 'active' then m.trial_ends_at end,
    case when m.status = 'active' and m.role = 'client' and s.fee_id is not null
              and private.client_payments_enabled(m.tenant_id) then s.status end,
    m.status = 'active' and m.role = 'client'
      and coalesce(s.status = 'unpaid' and s.fee_id is not null
                   and private.client_block_active(m.tenant_id), false)
  from public.tenant_members m
  join public.tenants t on t.id = m.tenant_id
  left join public.client_subscriptions s
    on s.tenant_id = m.tenant_id and s.client_id = m.user_id
  where m.user_id = auth.uid()
  order by m.created_at;
$$;
grant execute on function public.my_spaces() to authenticated;

-- Errores: 'not_authenticated', 'not_allowed' (no es cliente activo de ese negocio).
create function public.get_my_client_payment(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_sub  public.client_subscriptions%rowtype;
  v_fee  public.client_fees%rowtype;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1 from public.tenant_members m
    where m.tenant_id = p_tenant_id and m.user_id = v_user
      and m.role = 'client' and m.status = 'active'
  ) then
    raise exception 'not_allowed';
  end if;

  if not private.client_payments_enabled(p_tenant_id) then
    return jsonb_build_object('enabled', false, 'status', 'none', 'blocked', false);
  end if;

  select * into v_sub from public.client_subscriptions s
  where s.tenant_id = p_tenant_id and s.client_id = v_user;
  if not found or v_sub.fee_id is null then
    return jsonb_build_object('enabled', true, 'status', 'none', 'blocked', false);
  end if;
  select * into v_fee from public.client_fees f where f.tenant_id = p_tenant_id and f.id = v_sub.fee_id;

  return jsonb_build_object(
    'enabled',            true,
    'status',             v_sub.status,
    'blocked',            v_sub.status = 'unpaid' and private.client_block_active(p_tenant_id),
    'amount_cents',       v_fee.amount_cents,
    'currency',           v_fee.currency,
    'current_period_end', v_sub.current_period_end
  );
end;
$$;
revoke all on function public.get_my_client_payment(uuid) from public, anon;
grant execute on function public.get_my_client_payment(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 7. PONER (O QUITAR) LA CUOTA DE UN CLIENTE: solo el dueño y con flag.
--    Con p_fee_id null se quita; si tenía suscripción en el proveedor, la
--    cancelación queda en la cola. Errores: 'not_allowed',
--    'client_payments_disabled', 'client_not_found', 'fee_not_found'.
-- ---------------------------------------------------------------------
create table private.provider_cancellations (
  id                        bigint generated always as identity primary key,
  provider_account_id       text,
  provider_subscription_id  text not null,
  reason                    text not null check (reason in ('removed', 'archived', 'deleted')),
  queued_at                 timestamptz not null default now(),
  processed_at              timestamptz
);
create index provider_cancellations_pending_idx
  on private.provider_cancellations (queued_at) where processed_at is null;
alter table private.provider_cancellations enable row level security;
revoke all on private.provider_cancellations from public, anon, authenticated;

create function public.assign_client_fee(p_tenant_id uuid, p_client_id uuid, p_fee_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_sub public.client_subscriptions%rowtype;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if not private.client_payments_enabled(p_tenant_id) then
    raise exception 'client_payments_disabled';
  end if;
  if not exists (
    select 1 from public.tenant_members m
    where m.tenant_id = p_tenant_id and m.user_id = p_client_id
      and m.role = 'client' and m.status = 'active'
  ) then
    raise exception 'client_not_found';
  end if;
  if p_fee_id is not null and not exists (
    select 1 from public.client_fees f
    where f.tenant_id = p_tenant_id and f.id = p_fee_id and f.is_active
  ) then
    raise exception 'fee_not_found';
  end if;

  select * into v_sub from public.client_subscriptions s
  where s.tenant_id = p_tenant_id and s.client_id = p_client_id for update;

  if found and v_sub.provider_subscription_id is not null
     and v_sub.fee_id is distinct from p_fee_id then
    -- Cambiar o quitar la cuota corta la suscripción anterior en el proveedor.
    insert into private.provider_cancellations (provider_account_id, provider_subscription_id, reason)
    values (v_sub.provider_account_id, v_sub.provider_subscription_id, 'removed');
    update public.client_subscriptions set
      fee_id = p_fee_id, status = 'none', current_period_end = null,
      provider_subscription_id = null, provider_customer_id = null
    where tenant_id = p_tenant_id and client_id = p_client_id;
  elsif found then
    update public.client_subscriptions set fee_id = p_fee_id
    where tenant_id = p_tenant_id and client_id = p_client_id;
  elsif p_fee_id is not null then
    insert into public.client_subscriptions (tenant_id, client_id, fee_id)
    values (p_tenant_id, p_client_id, p_fee_id);
  end if;
end;
$$;
revoke all on function public.assign_client_fee(uuid, uuid, uuid) from public, anon;
grant execute on function public.assign_client_fee(uuid, uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 8. COLA "CANCELAR EN EL PROVEEDOR" (D-fase6-16)
--    Sin datos personales: solo la cuenta conectada y la suscripción del
--    proveedor. Sobrevive al borrado de la persona y del negocio. La
--    procesa el 6.14.
--    * Se borra una suscripción de cliente (purga, borrar la cuenta o el
--      negocio, en cascada): trigger BEFORE DELETE.
--    * Un cliente pasa a archivado (baja del coach o salir): trigger sobre
--      tenant_members; la suscripción vuelve a 'none'.
-- ---------------------------------------------------------------------
create function private.queue_cancel_on_subscription_delete()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.provider_subscription_id is not null then
    insert into private.provider_cancellations (provider_account_id, provider_subscription_id, reason)
    values (old.provider_account_id, old.provider_subscription_id, 'deleted');
  end if;
  return old;
end;
$$;
revoke all on function private.queue_cancel_on_subscription_delete() from public, anon, authenticated;
create trigger client_subscriptions_queue_cancel
  before delete on public.client_subscriptions
  for each row execute function private.queue_cancel_on_subscription_delete();

create function private.queue_cancel_on_archive()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_sub public.client_subscriptions%rowtype;
begin
  select * into v_sub from public.client_subscriptions s
  where s.tenant_id = new.tenant_id and s.client_id = new.user_id for update;
  if found and v_sub.provider_subscription_id is not null then
    insert into private.provider_cancellations (provider_account_id, provider_subscription_id, reason)
    values (v_sub.provider_account_id, v_sub.provider_subscription_id, 'archived');
    update public.client_subscriptions set
      status = 'none', current_period_end = null,
      provider_subscription_id = null, provider_customer_id = null
    where tenant_id = new.tenant_id and client_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.queue_cancel_on_archive() from public, anon, authenticated;
create trigger tenant_members_queue_cancel_on_archive
  after update of status on public.tenant_members
  for each row
  when (old.status = 'active' and new.status = 'archived' and new.role = 'client')
  execute function private.queue_cancel_on_archive();


-- ---------------------------------------------------------------------
-- 9. PURGA Y EXPORTACIÓN (D-fase6-16): igual que en la migración 37 (6.5),
--    más las cuotas y el estado de pago de quien se purga o exporta.
--    delete_my_account no cambia: llama a la purga y, si borra el negocio,
--    caen en cascada las suscripciones (y el trigger las deja en la cola).
-- ---------------------------------------------------------------------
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
  -- personales; solo se vacía quién invitó.
  update public.tenant_invites set is_active = false, invited_by = null
  where tenant_id = p_tenant and invited_by = p_user;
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

create or replace function public.export_my_data()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  return jsonb_build_object(
    'schema_version', 1,
    'generated_at', now(),

    'profile', (
      select to_jsonb(p) || jsonb_build_object(
        'email', (select u.email from auth.users u where u.id = v_user))
      from public.profiles p where p.user_id = v_user
    ),

    'spaces', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant_id', m.tenant_id, 'tenant_name', t.name,
               'role', m.role, 'status', m.status, 'joined_at', m.created_at,
               'came_with_friend_pass', m.invited_by is not null)
             order by m.created_at)
      from public.tenant_members m
      join public.tenants t on t.id = m.tenant_id
      where m.user_id = v_user
    ), '[]'::jsonb),

    -- Pases para un amigo que creó (D-fase6-8): sin el código, que es un
    -- secreto de acceso, ni datos de a quién se lo dio.
    'friend_passes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant_id', i.tenant_id, 'created_at', i.created_at,
               'is_active', i.is_active, 'used_at', i.used_at)
             order by i.created_at)
      from public.tenant_invites i
      where i.invited_by = v_user and i.is_friend_pass
    ), '[]'::jsonb),
    'friends_invited', (
      select count(*)::int from public.tenant_members m where m.invited_by = v_user
    ),

    -- Lo que paga a sus coaches (D-fase6-16): cuota y estado; sin los
    -- identificadores del proveedor.
    'client_payments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant_id', s.tenant_id, 'status', s.status,
               'fee_name', f.name, 'amount_cents', f.amount_cents, 'currency', f.currency,
               'current_period_end', s.current_period_end)
             order by s.tenant_id)
      from public.client_subscriptions s
      left join public.client_fees f on f.tenant_id = s.tenant_id and f.id = s.fee_id
      where s.client_id = v_user
    ), '[]'::jsonb),

    'consents', jsonb_build_object(
      'terms', (select jsonb_build_object('version', p.terms_version,
                                          'accepted_at', p.terms_accepted_at)
                from public.profiles p where p.user_id = v_user),
      'health', coalesce((
        select jsonb_agg(to_jsonb(h) order by h.tenant_id)
        from public.health_consents h where h.user_id = v_user
      ), '[]'::jsonb)
    ),

    'workouts', coalesce((
      select jsonb_agg(to_jsonb(w) || jsonb_build_object('exercises', coalesce((
               select jsonb_agg(to_jsonb(we) || jsonb_build_object(
                        'exercise_name', e.name,
                        'exercise_library_key', e.library_key,
                        'sets', coalesce((
                          select jsonb_agg(to_jsonb(s) order by s.is_warmup desc, s.set_number, s.side)
                          from public.workout_sets s
                          where s.tenant_id = we.tenant_id and s.workout_exercise_id = we.id
                        ), '[]'::jsonb))
                      order by we.position)
               from public.workout_exercises we
               join public.exercises e on e.tenant_id = we.tenant_id and e.id = we.exercise_id
               where we.tenant_id = w.tenant_id and we.workout_id = w.id
             ), '[]'::jsonb))
             order by w.performed_on, w.started_at)
      from public.workouts w where w.client_id = v_user
    ), '[]'::jsonb),

    'body_weights', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.measured_on)
      from public.body_weights b where b.user_id = v_user
    ), '[]'::jsonb),

    'body_measurements', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.measured_on, b.kind)
      from public.body_measurements b where b.user_id = v_user
    ), '[]'::jsonb),

    'exercise_setups', coalesce((
      select jsonb_agg(to_jsonb(s) || jsonb_build_object(
               'exercise_name', e.name, 'exercise_library_key', e.library_key)
             order by s.tenant_id, e.name)
      from public.client_exercise_setups s
      join public.exercises e on e.tenant_id = s.tenant_id and e.id = s.exercise_id
      where s.client_id = v_user
    ), '[]'::jsonb),

    'missed_days', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.missed_on)
      from public.program_missed_days d
      join public.programs p on p.tenant_id = d.tenant_id and p.id = d.program_id
      where p.client_id = v_user
    ), '[]'::jsonb),

    'missed_day_rules', coalesce((
      select jsonb_agg((to_jsonb(r) - 'created_by') order by r.starts_on)
      from public.program_missed_day_rules r
      join public.programs p on p.tenant_id = r.tenant_id and p.id = r.program_id
      where p.client_id = v_user
    ), '[]'::jsonb),

    'programs', coalesce((
      select jsonb_agg((to_jsonb(p) - 'created_by') || jsonb_build_object('blocks', coalesce((
               select jsonb_agg(to_jsonb(b) || jsonb_build_object('days', coalesce((
                        select jsonb_agg(to_jsonb(d) || jsonb_build_object('exercises', coalesce((
                                 select jsonb_agg(to_jsonb(de) || jsonb_build_object(
                                          'exercise_name', e.name,
                                          'exercise_library_key', e.library_key,
                                          'sets', coalesce((
                                            select jsonb_agg(to_jsonb(ps) order by ps.position)
                                            from public.program_sets ps
                                            where ps.tenant_id = de.tenant_id and ps.day_exercise_id = de.id
                                          ), '[]'::jsonb))
                                        order by de.position)
                                 from public.program_day_exercises de
                                 join public.exercises e on e.tenant_id = de.tenant_id and e.id = de.exercise_id
                                 where de.tenant_id = d.tenant_id and de.day_id = d.id
                               ), '[]'::jsonb))
                               order by d.day_number)
                        from public.program_days d
                        where d.tenant_id = b.tenant_id and d.block_id = b.id
                      ), '[]'::jsonb))
                      order by b.position)
               from public.program_blocks b
               where b.tenant_id = p.tenant_id and b.program_id = p.id
             ), '[]'::jsonb))
             order by p.created_at)
      from public.programs p where p.client_id = v_user
    ), '[]'::jsonb)
  );
end;
$$;
