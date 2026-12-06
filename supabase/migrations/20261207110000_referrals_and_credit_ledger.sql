-- =====================================================================
-- Migración 38: coaches embajadores y libro de saldo
-- (Fase 6, PR 6.6, CRÍTICO D-148: no se fusiona sin el OK P6-3)
--
-- DECISIONES D-fase5-4, D-fase5-7 y D-fase6-2, 5, 9, 10 y 16.
-- Todo nace APAGADO: flag `coach_referrals` (release; sin tenant_features
-- no vale para nadie). Sin cuentas, claves ni cobros reales: la función
-- privada que apunta el saldo la llamará el proveedor (6.14) y aquí solo
-- se prueba con datos inventados.
--
-- EXCEPCIÓN DE ARQUITECTURA §8 (para el OK de P6-3): las tablas nuevas
-- viven en el esquema `private` (no expuesto por la API), con RLS
-- activado y SIN permisos ni políticas: solo las leen las funciones
-- `security definer` de abajo. Por eso no llevan clave compuesta
-- (tenant_id, …) ni el test de aislamiento de la plantilla: el test 38
-- comprueba que `authenticated` no lee ni escribe nada y que un negocio
-- solo ve lo suyo por las funciones públicas. `referral_events` y
-- `referral_pending_refunds` no llevan tenant_id: son claves de
-- idempotencia de los avisos del proveedor, como `billing_events`.
--
-- Reglas del saldo (D-fase6-9 y 10):
--  * 20 % de lo cobrado de verdad: sin impuestos ni la parte pagada con
--    saldo; entero (división entera). Nunca efectivo.
--  * Solo los 12 primeros meses desde el PRIMER cobro del invitado (con
--    un día de margen, para que una renovación adelantada del mes 13 no
--    cuente) y solo si quien invita está de pago en ese momento.
--  * Un reembolso o contracargo resta el 20 % de lo devuelto, con tope en
--    lo abonado por ese cobro; si ese cobro no sumó, no resta; si llega
--    antes que su cobro se guarda y se aplica al llegar.
--  * Cada aviso se aplica una vez (event_id) y cada cobro, una vez
--    (charge_id). El saldo va por moneda.
-- =====================================================================

insert into public.features (key, kind, description, sunset_at) values
  ('coach_referrals', 'release',
   'Coaches embajadores y saldo a favor (Fase 6). Apagado hasta el OK del propietario (P6-3).',
   '2027-12-31');


-- ---------------------------------------------------------------------
-- 1. TABLAS (esquema private)
-- ---------------------------------------------------------------------
-- Un código por negocio de pago, para invitar a otros coaches.
create table private.referral_codes (
  tenant_id   uuid primary key references public.tenants(id) on delete cascade,
  code        text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  created_at  timestamptz not null default now()
);

-- Quién invitó a qué negocio. Un negocio solo puede venir de uno. Sin
-- datos de personas: solo los dos negocios.
create table private.referrals (
  invitee_tenant_id  uuid primary key references public.tenants(id) on delete cascade,
  inviter_tenant_id  uuid not null references public.tenants(id) on delete cascade,
  claimed_at         timestamptz not null default now(),
  first_paid_at      timestamptz,
  check (invitee_tenant_id <> inviter_tenant_id)
);
create index referrals_inviter_idx on private.referrals (inviter_tenant_id);

-- Cada cobro del invitado que entró en cuenta: cuánto sumó y cuánto se
-- ha restado ya (el tope de los reembolsos).
create table private.referral_charges (
  charge_id          text primary key check (char_length(charge_id) between 1 and 200),
  -- Si el negocio invitado se borra, el cobro se queda (importes y moneda no
  -- son datos personales): un reembolso posterior aún debe poder restarse.
  invitee_tenant_id  uuid references public.tenants(id) on delete set null,
  inviter_tenant_id  uuid not null references public.tenants(id) on delete cascade,
  currency           char(3) not null check (currency ~ '^[A-Z]{3}$'),
  credited_cents     integer not null default 0 check (credited_cents >= 0),
  reversed_cents     integer not null default 0 check (reversed_cents >= 0),
  recorded_at        timestamptz not null default now(),
  check (reversed_cents <= credited_cents)
);

-- Reembolsos y contracargos que llegaron antes que su cobro.
create table private.referral_pending_refunds (
  event_id             text primary key,
  kind                 text not null check (kind in ('refund', 'dispute')),
  charge_id            text not null,
  refunded_base_cents  integer not null check (refunded_base_cents >= 0),
  recorded_at          timestamptz not null default now()
);
create index referral_pending_refunds_charge_idx on private.referral_pending_refunds (charge_id);

-- Todo aviso visto: aplicar dos veces el mismo no cambia nada, ni siquiera
-- si entonces no sumó y ahora sí cumpliría las condiciones.
create table private.referral_events (
  event_id     text primary key check (char_length(event_id) between 1 and 200),
  kind         text not null,
  outcome      text not null,
  recorded_at  timestamptz not null default now()
);

-- El libro: importes en céntimos con su moneda (D-fase5-4). Positivo suma,
-- negativo resta. Solo se añade; nada se edita.
create table private.credit_entries (
  id                bigint generated always as identity primary key,
  tenant_id         uuid not null references public.tenants(id) on delete cascade,
  currency          char(3) not null check (currency ~ '^[A-Z]{3}$'),
  amount_cents      integer not null check (amount_cents <> 0),
  reason            text not null check (reason in ('referral_payment', 'referral_refund', 'referral_dispute')),
  source_tenant_id  uuid references public.tenants(id) on delete set null,
  source_charge_id  text not null,
  event_id          text not null unique,
  created_at        timestamptz not null default now()
);
create index credit_entries_tenant_idx on private.credit_entries (tenant_id, currency, created_at desc);

alter table private.referral_codes           enable row level security;
alter table private.referrals                enable row level security;
alter table private.referral_charges         enable row level security;
alter table private.referral_pending_refunds enable row level security;
alter table private.referral_events          enable row level security;
alter table private.credit_entries           enable row level security;
revoke all on private.referral_codes, private.referrals, private.referral_charges,
  private.referral_pending_refunds, private.referral_events, private.credit_entries
  from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. AUXILIARES (privadas, sin permisos)
-- ---------------------------------------------------------------------
create function private.referrals_enabled(p_tenant uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenant_effective_features f
    where f.tenant_id = p_tenant and f.feature_key = 'coach_referrals' and f.enabled
  );
$$;
revoke all on function private.referrals_enabled(uuid) from public, anon, authenticated;

-- ¿Es un negocio de pago ahora mismo? Plan de pago, suscripción viva y el
-- negocio al día.
create function private.is_paying_tenant(p_tenant uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenants t
    join public.tenant_subscriptions s on s.tenant_id = t.id
    where t.id = p_tenant
      and t.plan <> 'free'
      and t.status in ('active', 'past_due')
      and s.status in ('active', 'past_due')
  );
$$;
revoke all on function private.is_paying_tenant(uuid) from public, anon, authenticated;

create function private.referral_attempts_locked(p_key text)
returns boolean
language sql stable set search_path = '' as $$
  select private.is_locked_out('referral_code', p_key, 10, interval '10 minutes', interval '15 minutes');
$$;
revoke all on function private.referral_attempts_locked(text) from public, anon, authenticated;

-- Lo que impide que ESTE negocio y ESTA persona reclamen un código, sin
-- mirar el código (D-fase6-10). null = puede. Lo usan claim_referral y
-- get_referral_overview.can_claim: las mismas reglas.
create function private.referral_claim_blocker(p_tenant uuid, p_user uuid)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_created timestamptz;
begin
  select t.created_at into v_created from public.tenants t where t.id = p_tenant;
  if v_created is null then
    return 'not_found';
  end if;
  if exists (select 1 from private.referrals r where r.invitee_tenant_id = p_tenant) then
    return 'already_claimed';
  end if;
  -- Solo cuentan coaches que no tenían ya un negocio.
  if exists (
    select 1
    from public.tenant_members o
    join public.tenants x on x.id = o.tenant_id
    where o.user_id = p_user and o.role = 'owner' and o.tenant_id <> p_tenant
      and x.created_at < v_created
  ) then
    return 'not_new_coach';
  end if;
  if now() > v_created + interval '30 days' then
    return 'window_expired';
  end if;
  -- Antes del primer pago: ni plan, ni suscripción, ni avisos del proveedor.
  if exists (
    select 1
    from public.tenants t
    left join public.tenant_subscriptions s on s.tenant_id = t.id
    where t.id = p_tenant
      and (t.plan <> 'free' or s.status <> 'none' or s.provider_subscription_id is not null)
  ) or exists (select 1 from private.billing_events e where e.tenant_id = p_tenant)
    or exists (select 1 from private.referral_charges c where c.invitee_tenant_id = p_tenant) then
    return 'already_paid';
  end if;
  return null;
end;
$$;
revoke all on function private.referral_claim_blocker(uuid, uuid) from public, anon, authenticated;

create function private.credit_balance(p_tenant uuid)
returns table (currency char(3), balance_cents bigint)
language sql stable security definer set search_path = '' as $$
  select e.currency, sum(e.amount_cents)::bigint
  from private.credit_entries e
  where e.tenant_id = p_tenant
  group by e.currency
  order by e.currency;
$$;
revoke all on function private.credit_balance(uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. RECLAMAR UN CÓDIGO (dueño del negocio nuevo)
--    Devuelve {status}. Lo que depende del código cuenta como intento
--    (tope: 10 cada 10 minutos). Errores: 'not_authenticated',
--    'not_allowed' (no es el dueño), 'referrals_disabled' (flag apagado).
--    Estados: 'claimed', 'rate_limited', 'invalid_code', 'self_referral',
--    'inviter_is_member', 'already_claimed', 'not_new_coach',
--    'window_expired', 'already_paid'.
-- ---------------------------------------------------------------------
create function public.claim_referral(p_tenant_id uuid, p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user    uuid := auth.uid();
  v_key     text;
  v_blocker text;
  v_inviter uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if not private.referrals_enabled(p_tenant_id) then
    raise exception 'referrals_disabled';
  end if;

  v_key := 'user:' || v_user::text;
  if private.referral_attempts_locked(v_key) then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  -- Reclamar y pagar no se cruzan: el negocio se bloquea.
  perform 1 from public.tenants t where t.id = p_tenant_id for update;

  v_blocker := private.referral_claim_blocker(p_tenant_id, v_user);
  if v_blocker is not null then
    return jsonb_build_object('status', v_blocker);
  end if;

  select c.tenant_id into v_inviter
  from private.referral_codes c
  where c.code = upper(trim(coalesce(p_code, '')));
  if v_inviter is null then
    perform private.record_hit('referral_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;
  if v_inviter = p_tenant_id then
    perform private.record_hit('referral_code', v_key);
    return jsonb_build_object('status', 'self_referral');
  end if;
  -- Quien reclama no puede ser nada del negocio que invita.
  if exists (
    select 1 from public.tenant_members m
    where m.tenant_id = v_inviter and m.user_id = v_user
  ) then
    perform private.record_hit('referral_code', v_key);
    return jsonb_build_object('status', 'inviter_is_member');
  end if;

  insert into private.referrals (invitee_tenant_id, inviter_tenant_id)
  values (p_tenant_id, v_inviter);

  insert into public.audit_log (tenant_id, actor_id, action)
  values (p_tenant_id, v_user, 'referral.claimed');

  return jsonb_build_object('status', 'claimed');
end;
$$;
revoke all on function public.claim_referral(uuid, text) from public, anon;
grant execute on function public.claim_referral(uuid, text) to authenticated;


-- ---------------------------------------------------------------------
-- 4. LO QUE VE EL DUEÑO (D-fase6-17)
--    Su código (lo crea la primera vez, y solo si el negocio es de pago),
--    cuántos negocios entraron con él (nunca cuáles), su saldo por
--    moneda y los últimos apuntes. `can_claim` y `claim_blocker` salen de
--    las mismas reglas que claim_referral. Errores: 'not_authenticated',
--    'not_allowed' (solo el dueño) y 'referrals_disabled'.
-- ---------------------------------------------------------------------
create function public.get_referral_overview(p_tenant_id uuid)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user    uuid := auth.uid();
  v_code    text;
  v_blocker text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if not private.referrals_enabled(p_tenant_id) then
    raise exception 'referrals_disabled';
  end if;

  if private.is_paying_tenant(p_tenant_id) then
    -- Dos llamadas a la vez: la clave primaria decide y las dos leen el mismo.
    loop
      select c.code into v_code from private.referral_codes c where c.tenant_id = p_tenant_id;
      exit when v_code is not null;
      begin
        insert into private.referral_codes (tenant_id, code)
        values (p_tenant_id, public.generate_invite_code())
        on conflict (tenant_id) do nothing;
      exception when unique_violation then
        null;   -- código repetido: se prueba con otro
      end;
    end loop;
  end if;

  v_blocker := private.referral_claim_blocker(p_tenant_id, v_user);

  return jsonb_build_object(
    'code',          v_code,
    'invited_count', (select count(*)::int from private.referrals r
                      where r.inviter_tenant_id = p_tenant_id),
    'balances', coalesce((
      select jsonb_agg(jsonb_build_object('currency', b.currency, 'balance_cents', b.balance_cents))
      from private.credit_balance(p_tenant_id) b
    ), '[]'::jsonb),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
               'at', e.created_at, 'reason', e.reason,
               'amount_cents', e.amount_cents, 'currency', e.currency)
             order by e.created_at desc, e.id desc)
      from (select * from private.credit_entries x
            where x.tenant_id = p_tenant_id
            order by x.created_at desc, x.id desc limit 50) e
    ), '[]'::jsonb),
    'claimed',       exists (select 1 from private.referrals r where r.invitee_tenant_id = p_tenant_id),
    'claim_blocker', v_blocker,
    'can_claim',     v_blocker is null
                     and not private.referral_attempts_locked('user:' || v_user::text)
  );
end;
$$;
revoke all on function public.get_referral_overview(uuid) from public, anon;
grant execute on function public.get_referral_overview(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 5. APUNTAR SALDO (la llamará el proveedor, 6.14; solo con service_role
--    desde una función pública que se hará entonces). Privada: nadie de
--    la app la llama.
--
--    private.record_referral_credit(
--      p_event_id, p_kind ('payment' | 'refund' | 'dispute'), p_charge_id,
--      p_tenant_id (el negocio que paga; solo para 'payment'), p_currency,
--      p_amount_cents,
--        payment: el total de la factura (con impuestos y con la parte
--                 pagada con saldo);
--        refund/dispute: lo devuelto SIN impuestos,
--      p_tax_cents, p_credit_applied_cents (solo 'payment'), p_event_at)
--    Resultado: 'credited', 'duplicate', 'duplicate_charge', 'no_referral',
--      'no_base', 'flag_off', 'out_of_window', 'inviter_not_paying',
--      'reversed', 'pending', 'no_credit', 'nothing_to_reverse'.
-- ---------------------------------------------------------------------
create function private.reverse_referral_credit(
  p_event_id text, p_kind text, p_charge_id text, p_refunded_base_cents integer
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_charge private.referral_charges%rowtype;
  v_amount integer;
begin
  select * into v_charge from private.referral_charges c where c.charge_id = p_charge_id for update;
  if not found then
    insert into private.referral_pending_refunds (event_id, kind, charge_id, refunded_base_cents)
    values (p_event_id, p_kind, p_charge_id, p_refunded_base_cents)
    on conflict (event_id) do nothing;
    return 'pending';
  end if;
  if v_charge.credited_cents = 0 then
    return 'no_credit';
  end if;
  -- El 20 % de lo devuelto, sin pasar de lo que ese cobro abonó y aún no se restó.
  v_amount := least(p_refunded_base_cents * 20 / 100, v_charge.credited_cents - v_charge.reversed_cents);
  if v_amount <= 0 then
    return 'nothing_to_reverse';
  end if;
  insert into private.credit_entries
    (tenant_id, currency, amount_cents, reason, source_tenant_id, source_charge_id, event_id)
  values (v_charge.inviter_tenant_id, v_charge.currency, -v_amount,
          case p_kind when 'dispute' then 'referral_dispute' else 'referral_refund' end,
          v_charge.invitee_tenant_id, p_charge_id, p_event_id);
  update private.referral_charges set reversed_cents = reversed_cents + v_amount
  where charge_id = p_charge_id;
  return 'reversed';
end;
$$;
revoke all on function private.reverse_referral_credit(text, text, text, integer)
  from public, anon, authenticated;

create function private.apply_referral_payment(
  p_event_id text, p_charge_id text, p_tenant_id uuid, p_currency text,
  p_amount_cents integer, p_tax_cents integer, p_credit_applied_cents integer,
  p_event_at timestamptz
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ref     private.referrals%rowtype;
  v_base    integer;
  v_credit  integer := 0;
  v_outcome text;
  v_pending record;
begin
  select * into v_ref from private.referrals r where r.invitee_tenant_id = p_tenant_id for update;
  if not found then
    return 'no_referral';
  end if;
  if p_amount_cents <= 0 then
    return 'no_base';   -- un cobro de 0 no empieza los 12 meses
  end if;
  if v_ref.first_paid_at is null then
    update private.referrals set first_paid_at = p_event_at where invitee_tenant_id = p_tenant_id;
    v_ref.first_paid_at := p_event_at;
  end if;

  -- Cada cobro, una vez, lo apunten uno o dos avisos.
  insert into private.referral_charges (charge_id, invitee_tenant_id, inviter_tenant_id, currency)
  values (p_charge_id, p_tenant_id, v_ref.inviter_tenant_id, upper(p_currency))
  on conflict (charge_id) do nothing;
  if not found then
    return 'duplicate_charge';
  end if;

  if not private.referrals_enabled(v_ref.inviter_tenant_id) then
    v_outcome := 'flag_off';
  elsif p_event_at >= v_ref.first_paid_at + interval '12 months' - interval '1 day' then
    v_outcome := 'out_of_window';
  elsif not private.is_paying_tenant(v_ref.inviter_tenant_id) then
    v_outcome := 'inviter_not_paying';
  else
    v_base   := greatest(0, p_amount_cents - p_tax_cents - p_credit_applied_cents);
    v_credit := v_base * 20 / 100;
    v_outcome := case when v_credit > 0 then 'credited' else 'no_base' end;
  end if;

  if v_credit > 0 then
    insert into private.credit_entries
      (tenant_id, currency, amount_cents, reason, source_tenant_id, source_charge_id, event_id)
    values (v_ref.inviter_tenant_id, upper(p_currency), v_credit, 'referral_payment',
            p_tenant_id, p_charge_id, p_event_id);
    update private.referral_charges set credited_cents = v_credit where charge_id = p_charge_id;
  end if;

  -- Reembolsos que llegaron antes que este cobro.
  for v_pending in
    select * from private.referral_pending_refunds r
    where r.charge_id = p_charge_id order by r.recorded_at, r.event_id
  loop
    perform private.reverse_referral_credit(
      v_pending.event_id, v_pending.kind, p_charge_id, v_pending.refunded_base_cents);
    delete from private.referral_pending_refunds where event_id = v_pending.event_id;
  end loop;

  return v_outcome;
end;
$$;
revoke all on function private.apply_referral_payment(
  text, text, uuid, text, integer, integer, integer, timestamptz
) from public, anon, authenticated;

create function private.record_referral_credit(
  p_event_id             text,
  p_kind                 text,
  p_charge_id            text,
  p_tenant_id            uuid,
  p_currency             text,
  p_amount_cents         integer,
  p_tax_cents            integer default 0,
  p_credit_applied_cents integer default 0,
  p_event_at             timestamptz default now()
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_outcome text;
begin
  if p_kind not in ('payment', 'refund', 'dispute') then
    raise exception 'invalid_kind';
  end if;
  if p_amount_cents is null or p_amount_cents < 0
     or coalesce(p_tax_cents, 0) < 0 or coalesce(p_credit_applied_cents, 0) < 0
     or p_currency is null or upper(p_currency) !~ '^[A-Z]{3}$' then
    raise exception 'invalid_amount';
  end if;

  -- Un cobro y su reembolso a la vez se atienden de uno en uno: si no, el
  -- reembolso podría no ver el cobro y quedarse huérfano.
  perform pg_advisory_xact_lock(hashtextextended(coalesce(p_charge_id, ''), 0));

  insert into private.referral_events (event_id, kind, outcome)
  values (p_event_id, p_kind, 'processing')
  on conflict (event_id) do nothing;
  if not found then
    return 'duplicate';
  end if;

  if p_kind = 'payment' then
    v_outcome := private.apply_referral_payment(
      p_event_id, p_charge_id, p_tenant_id, p_currency, p_amount_cents,
      coalesce(p_tax_cents, 0), coalesce(p_credit_applied_cents, 0), coalesce(p_event_at, now()));
  else
    v_outcome := private.reverse_referral_credit(p_event_id, p_kind, p_charge_id, p_amount_cents);
  end if;

  update private.referral_events set outcome = v_outcome where event_id = p_event_id;
  return v_outcome;
end;
$$;
revoke all on function private.record_referral_credit(
  text, text, text, uuid, text, integer, integer, integer, timestamptz
) from public, anon, authenticated;
