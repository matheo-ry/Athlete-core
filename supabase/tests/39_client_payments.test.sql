-- =====================================================================
-- Cuotas de los clientes y estado de pago (PR 6.8, migración
-- 20261207120000). Sin proveedor: los avisos se aplican a mano con la
-- función privada, como lo hará el 6.14. Datos inventados.
--
-- P es la coach de "Pro" y S su staff. C1..C7 son clientes de Pro; D, de
-- "Norte", cuya coach es N.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(76);

-- Cuántas filas cambia un UPDATE (con la política de quien llama).
create function pg_temp.upd(p_sql text) returns int language plpgsql as $fn$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$fn$;
grant execute on function pg_temp.upd(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-pro@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-pro@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-1@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-2@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-3@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'client-4@example.test'),
  ('00000000-0000-4000-8000-0000000000c5', 'client-5@example.test'),
  ('00000000-0000-4000-8000-0000000000c6', 'client-6@example.test'),
  ('00000000-0000-4000-8000-0000000000c7', 'client-7@example.test'),
  ('00000000-0000-4000-8000-0000000000d1', 'client-d@example.test');
select set_config('t.p',  '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n',  '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.s',  '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.c1', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.c2', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.c3', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select set_config('t.c4', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select set_config('t.c5', '{"sub":"00000000-0000-4000-8000-0000000000c5","role":"authenticated"}', true);
select set_config('t.c6', '{"sub":"00000000-0000-4000-8000-0000000000c6","role":"authenticated"}', true);
select set_config('t.c7', '{"sub":"00000000-0000-4000-8000-0000000000c7","role":"authenticated"}', true);
select set_config('t.d',  '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select set_config('t.u1', '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.u2', '00000000-0000-4000-8000-0000000000c2', true);
select set_config('t.u3', '00000000-0000-4000-8000-0000000000c3', true);
select set_config('t.u4', '00000000-0000-4000-8000-0000000000c4', true);
select set_config('t.u5', '00000000-0000-4000-8000-0000000000c5', true);
select set_config('t.u6', '00000000-0000-4000-8000-0000000000c6', true);
select set_config('t.u7', '00000000-0000-4000-8000-0000000000c7', true);
select set_config('t.ud', '00000000-0000-4000-8000-0000000000d1', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select set_config('t.pro', public.create_tenant('Pro', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
-- Plan grande: caben todos.
update public.tenants set plan = 'max' where id in (current_setting('t.pro')::uuid, current_setting('t.norte')::uuid);
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.pro')::uuid and is_active and trial_days is null), true);
select set_config('t.code_n', (select code from public.tenant_invites
  where tenant_id = current_setting('t.norte')::uuid and is_active and trial_days is null), true);
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c2'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c3'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c4'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c5'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c6'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.c7'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.d'), true);
select public.join_tenant_with_code(current_setting('t.code_n'));

-- Una cuota, las cuentas conectadas y un estado "unpaid" para C1, C4, C5, C6,
-- "past_due" para C2 y nada para C3 (escrito como lo dejaría el proveedor).
set local role postgres;
insert into public.client_fees (tenant_id, name, amount_cents, currency)
values (current_setting('t.pro')::uuid, 'Mensual', 4500, 'EUR');
select set_config('t.fee', (select id::text from public.client_fees
  where tenant_id = current_setting('t.pro')::uuid), true);
insert into private.connected_accounts (tenant_id, provider, account_id) values
  (current_setting('t.pro')::uuid, 'test', 'acct_pro'),
  (current_setting('t.norte')::uuid, 'test', 'acct_norte');
insert into public.client_subscriptions
  (tenant_id, client_id, fee_id, status, provider_account_id, provider_customer_id, provider_subscription_id)
select current_setting('t.pro')::uuid, u::uuid, current_setting('t.fee')::uuid, st, 'acct_pro', 'cus_' || n, 'sub_' || n
from (values (current_setting('t.u1'), 'unpaid', '1'), (current_setting('t.u2'), 'past_due', '2'),
             (current_setting('t.u4'), 'unpaid', '4'), (current_setting('t.u5'), 'unpaid', '5'),
             (current_setting('t.u6'), 'unpaid', '6')) as v(u, st, n);
-- C7: sin cuota (fee_id null) pero con un estado raro: nunca se bloquea.
insert into public.client_subscriptions (tenant_id, client_id, status)
values (current_setting('t.pro')::uuid, current_setting('t.u7')::uuid, 'unpaid');
-- Algo que leer: una rutina de C1.
insert into public.programs (tenant_id, name, client_id, starts_on)
values (current_setting('t.pro')::uuid, 'Rutina de prueba', current_setting('t.u1')::uuid, current_date);

-- ----- 1. Sin flag o sin ajuste, un unpaid sigue entrando -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true,
  'sin flag ni ajuste, un unpaid entra');
set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.pro')::uuid, 'client_payments', true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true,
  'con el flag pero sin el ajuste, entra');
set local role postgres;
update public.tenant_features set enabled = false
where tenant_id = current_setting('t.pro')::uuid and feature_key = 'client_payments';
update public.tenants set client_payments_block_unpaid = true where id = current_setting('t.pro')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true,
  'con el ajuste pero sin flag, entra');

-- ----- 2. Con ambos, no lee ni escribe; al volver a active, todo vuelve -----
set local role postgres;
update public.tenant_features set enabled = true
where tenant_id = current_setting('t.pro')::uuid and feature_key = 'client_payments';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), false,
  'con flag y ajuste, un unpaid con cuota no entra');
select is((select count(*)::int from public.programs), 0, 'y no lee su rutina');
select is((select count(*)::int from public.tenants where id = current_setting('t.pro')::uuid), 0,
  'ni el negocio');
select throws_ok($$ insert into public.exercises (tenant_id, name, measurement)
                    values (current_setting('t.pro')::uuid, 'Mío', 'weight_reps') $$,
  '42501', null, 'ni escribe');
select set_config('request.jwt.claims', current_setting('t.c2'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true, 'un past_due entra');
select set_config('request.jwt.claims', current_setting('t.c3'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true, 'quien no tiene cuota entra');
select set_config('request.jwt.claims', current_setting('t.c7'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true,
  'ni con un estado impagado si no tiene cuota definida');
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['owner']), true, 'el dueño siempre entra');

-- ----- 3. Avisos del proveedor: idempotentes, viejos, de otra cuenta -----
set local role postgres;
select is(private.apply_client_payment_change('e1', 'acct_pro', 'sub_1', 'cus_1', 'active',
                                              now() + interval '30 days', now() - interval '1 hour'),
  'applied', 'un aviso de la cuenta conectada se aplica');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.is_member(current_setting('t.pro')::uuid, array['client']), true,
  'al volver a active, entra otra vez');
select is((select count(*)::int from public.programs), 1, 'y recupera sus datos');
-- Pase de amigo (6.5) encendido en Pro: C1, al día, crea el suyo.
set local role postgres;
select private.set_trial_purge(true);
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.pro')::uuid, 'friend_pass', true);
update public.tenants set friend_pass_enabled = true where id = current_setting('t.pro')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select set_config('t.pass', public.create_friend_pass(current_setting('t.pro')::uuid), true);
select is(char_length(current_setting('t.pass')), 8, 'al día, C1 crea su pase de amigo');
set local role postgres;
select is(private.apply_client_payment_change('e1', 'acct_pro', 'sub_1', 'cus_1', 'unpaid', null, now()),
  'duplicate', 'el mismo aviso otra vez no cambia nada');
select is(private.apply_client_payment_change('e2', 'acct_pro', 'sub_1', 'cus_1', 'unpaid', null,
                                              now() - interval '2 hours'),
  'stale', 'uno más viejo que el último, tampoco');
select is((select status from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u1')::uuid),
  'active', 'y sigue active');
select is(private.apply_client_payment_change('e3', 'acct_norte', 'sub_1', null, 'unpaid', null, now()),
  'unknown_subscription', 'un aviso de otra cuenta conectada no toca clientes de otro negocio');
select is(private.apply_client_payment_change('e4', 'acct_ajena', 'sub_1', null, 'unpaid', null, now()),
  'unknown_account', 'una cuenta que no es de nadie, nada');
select is((select status from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u1')::uuid),
  'active', 'C1 no se movió');
select throws_ok($$ select private.apply_client_payment_change('e5', 'acct_pro', 'sub_1', null, 'cancelado', null) $$,
  'P0001', 'invalid_status', 'un estado raro falla');
select is(private.apply_client_payment_change('e6', 'acct_pro', 'sub_1', 'cus_1', 'unpaid', null, now()),
  'applied', 'otro aviso nuevo: unpaid');

-- Bloqueado, tampoco crea pases ni vale el que tenía; al pagar, vuelve a valer.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.pro')::uuid) $$,
  'P0001', 'not_allowed', 'un unpaid bloqueado no puede crear pases');
select is(public.preview_invite(current_setting('t.pass')) ->> 'status', 'invalid_code',
  'y su pase vigente ya no se canjea');
set local role postgres;
-- p_event_at nulo: se toma la hora actual, no se rompe.
select is(private.apply_client_payment_change('e7', 'acct_pro', 'sub_1', 'cus_1', 'active', null, null),
  'applied', 'un aviso sin hora se aplica con la actual');
select is(public.preview_invite(current_setting('t.pass')) ->> 'trial_days', '7',
  'al volver a active, su pase vuelve a valer');
select is(private.apply_client_payment_change('e8', 'acct_pro', 'sub_1', 'cus_1', 'unpaid', null, now()),
  'applied', 'y otra vez unpaid para lo que sigue');
select throws_ok($$ insert into public.client_subscriptions (tenant_id, client_id, provider_subscription_id)
                    values (current_setting('t.pro')::uuid, gen_random_uuid(), 'sub_x') $$,
  '23514', null, 'una suscripción del proveedor sin cuenta conectada no se guarda');

-- ----- 4. El bloqueado puede salir, ver su estado y borrar su cuenta -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is(public.get_my_client_payment(current_setting('t.pro')::uuid) ->> 'blocked', 'true',
  'get_my_client_payment funciona bloqueado y dice blocked');
select is((public.get_my_client_payment(current_setting('t.pro')::uuid) ->> 'amount_cents')::int, 4500,
  'y su cuota');
select is((select payment_status || '/' || access_blocked::text from public.my_spaces()
           where tenant_id = current_setting('t.pro')::uuid), 'unpaid/true',
  'my_spaces devuelve su estado y el bloqueo');
select is((select count(*)::int from public.client_subscriptions), 1,
  'lee solo su propia fila de pago');
select throws_ok($$ update public.client_subscriptions set status = 'active' $$,
  '42501', null, 'y no cambia su estado');
select is(public.export_my_data() -> 'client_payments' -> 0 ->> 'status', 'unpaid',
  'export_my_data lo incluye');
select is(public.export_my_data() ->> 'client_payments' ~ 'sub_|cus_|acct_', false,
  'sin identificadores del proveedor');
-- Retirar el consentimiento de salud (C6, bloqueado).
set local role postgres;
insert into public.health_consents (tenant_id, user_id, granted_at, text_version) values
  (current_setting('t.pro')::uuid, current_setting('t.u6')::uuid, now(), 'v1'),
  (current_setting('t.pro')::uuid, current_setting('t.u1')::uuid, now(), 'v1');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is((select count(*)::int from public.health_consents), 1,
  'un bloqueado lee su propio consentimiento (para poder retirarlo)');
select is((select count(*)::int from public.health_consents where user_id = current_setting('t.u6')::uuid), 0,
  'y no el de otro cliente');
select is(public.has_health_consent(current_setting('t.pro')::uuid, current_setting('t.u1')::uuid), true,
  'y su consentimiento sigue dado hasta que lo retire');
set local role postgres;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c6'), true);
select lives_ok($$ select public.withdraw_health_consent(current_setting('t.pro')::uuid) $$,
  'un bloqueado retira su consentimiento de salud');
-- Dejar al coach (C4, bloqueado): la cancelación queda en la cola.
select set_config('request.jwt.claims', current_setting('t.c4'), true);
select lives_ok($$ select public.leave_coach(current_setting('t.pro')::uuid) $$, 'un bloqueado puede dejar al coach');
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_4'),
  'archived', 'y la cancelación queda en la cola');
select is((select status || '/' || coalesce(provider_subscription_id, 'null') from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u4')::uuid),
  'none/null', 'su suscripción vuelve a none sin id del proveedor');
-- Borrar la cuenta (C5, bloqueado).
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c5'), true);
select lives_ok($$ select public.delete_my_account() $$, 'un bloqueado borra su cuenta');
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_5'),
  'deleted', 'y la cancelación queda en la cola');
select is((select count(*)::int from private.provider_cancellations
           where to_jsonb(provider_cancellations)::text ~ (current_setting('t.u4') || '|' || current_setting('t.u5'))), 0,
  'la cola no lleva datos personales');

-- ----- 4b. Otro negocio vivo no ve ni toca nada de Pro -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is((select count(*)::int from public.client_fees where tenant_id = current_setting('t.pro')::uuid), 0,
  'la coach de otro negocio no lee las cuotas de Pro');
select is((select count(*)::int from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid), 0, 'ni sus estados de pago');
select throws_ok($$ insert into public.client_fees (tenant_id, name, amount_cents, currency)
                    values (current_setting('t.pro')::uuid, 'Ajena', 100, 'EUR') $$,
  '42501', null, 'ni crea cuotas en Pro');
select throws_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid,
                                                    current_setting('t.fee')::uuid) $$,
  'P0001', 'not_allowed', 'ni asigna cuotas de Pro');
select set_config('request.jwt.claims', current_setting('t.d'), true);
select is((select count(*)::int from public.client_fees where tenant_id = current_setting('t.pro')::uuid), 0,
  'un cliente de otro negocio no lee las cuotas de Pro');
select is((select count(*)::int from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid), 0, 'ni sus estados de pago');

-- ----- 5. Dar de baja (coach) y purgar -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select public.archive_client(current_setting('t.pro')::uuid, current_setting('t.u2')::uuid);
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_2'),
  'archived', 'dar de baja deja la cancelación en la cola');
-- Purgar: le ponemos un id de proveedor a mano a un archivado y el dueño lo borra.
update public.client_subscriptions set provider_subscription_id = 'sub_2b', provider_account_id = 'acct_pro'
where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u2')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select public.purge_client_data(current_setting('t.pro')::uuid, current_setting('t.u2')::uuid);
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_2b'),
  'deleted', 'purgar deja la cancelación en la cola');
select is((select count(*)::int from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u2')::uuid), 0,
  'y su fila de pago se va');
-- Borrar la cuenta de un dueño: sus clientes archivados y sus suscripciones caen con el negocio.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select public.archive_client(current_setting('t.norte')::uuid, current_setting('t.ud')::uuid);
set local role postgres;
insert into public.client_fees (tenant_id, name, amount_cents, currency)
values (current_setting('t.norte')::uuid, 'Mensual', 3000, 'EUR');
insert into public.client_subscriptions
  (tenant_id, client_id, fee_id, status, provider_account_id, provider_subscription_id)
select current_setting('t.norte')::uuid, current_setting('t.ud')::uuid, f.id, 'active', 'acct_norte', 'sub_d'
from public.client_fees f where f.tenant_id = current_setting('t.norte')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select lives_ok($$ select public.delete_my_account() $$, 'la dueña borra su cuenta (y su negocio)');
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_d'),
  'deleted', 'y la suscripción de su cliente queda en la cola');

-- ----- 6. Quién lee y quién escribe -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.s'), true);
select is((select count(*)::int from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid) > 0, true, 'el staff lee los estados de pago del negocio');
select is((select count(*)::int from public.client_fees), 1, 'y las cuotas');
select is(pg_temp.upd($q$update public.tenants set client_payments_block_unpaid = false
                         where id = current_setting('t.pro')::uuid$q$), 0, 'el staff no cambia el ajuste');
select throws_ok($$ insert into public.client_fees (tenant_id, name, amount_cents, currency)
                    values (current_setting('t.pro')::uuid, 'X', 100, 'EUR') $$,
  '42501', null, 'ni crea cuotas');
select set_config('request.jwt.claims', current_setting('t.c3'), true);
select is((select count(*)::int from public.client_fees), 0, 'un cliente no lee las cuotas');
select is(pg_temp.upd($q$update public.tenants set client_payments_block_unpaid = false
                         where id = current_setting('t.pro')::uuid$q$), 0, 'ni cambia el ajuste');
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is(pg_temp.upd($q$update public.tenants set client_payments_block_unpaid = false
                         where id = current_setting('t.pro')::uuid$q$), 1, 'el dueño sí');
select lives_ok($$ insert into public.client_fees (tenant_id, name, amount_cents, currency)
                   values (current_setting('t.pro')::uuid, 'Trimestre', 12000, 'EUR') $$,
  'el dueño crea una cuota (con el flag encendido)');
select throws_ok($$ insert into public.client_fees (tenant_id, name, amount_cents, currency)
                    values (current_setting('t.pro')::uuid, 'Cero', 0, 'EUR') $$,
  '23514', null, 'pero no de 0 céntimos');
select throws_ok($$ update public.client_fees set amount_cents = 1 $$, '42501', null,
  'ni cambia el importe de una existente (se desactiva y se crea otra)');
set local role postgres;
update public.tenant_features set enabled = false
where tenant_id = current_setting('t.pro')::uuid and feature_key = 'client_payments';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select throws_ok($$ insert into public.client_fees (tenant_id, name, amount_cents, currency)
                    values (current_setting('t.pro')::uuid, 'Otra', 5000, 'EUR') $$,
  '42501', null, 'con el flag apagado, la base de datos no deja crear cuotas');
select throws_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid,
                                                    current_setting('t.fee')::uuid) $$,
  'P0001', 'client_payments_disabled', 'ni poner una cuota');
set local role postgres;
update public.tenant_features set enabled = true
where tenant_id = current_setting('t.pro')::uuid and feature_key = 'client_payments';
set local role authenticated;

-- ----- 7. assign_client_fee -----
select set_config('request.jwt.claims', current_setting('t.p'), true);
select lives_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid,
                                                   current_setting('t.fee')::uuid) $$,
  'el dueño pone una cuota a un cliente');
select is((select status from public.client_subscriptions
           where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u3')::uuid),
  'none', 'queda en none hasta que pague');
select throws_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, gen_random_uuid(),
                                                    current_setting('t.fee')::uuid) $$,
  'P0001', 'client_not_found', 'a alguien que no es su cliente, no');
select throws_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid,
                                                    gen_random_uuid()) $$,
  'P0001', 'fee_not_found', 'con una cuota que no existe, no');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok($$ select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid,
                                                    current_setting('t.fee')::uuid) $$,
  'P0001', 'not_allowed', 'el staff no');
set local role postgres;
update public.client_subscriptions set status = 'active', provider_account_id = 'acct_pro',
  provider_subscription_id = 'sub_3'
where tenant_id = current_setting('t.pro')::uuid and client_id = current_setting('t.u3')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select public.assign_client_fee(current_setting('t.pro')::uuid, current_setting('t.u3')::uuid, null);
set local role postgres;
select is((select reason from private.provider_cancellations where provider_subscription_id = 'sub_3'),
  'removed', 'quitar la cuota de quien paga deja la cancelación en la cola');

-- ----- 8. La purga cubre las cuotas -----
select private.purge_member_data(current_setting('t.pro')::uuid, current_setting('t.u6')::uuid);
select is((select count(*)::int from private.provider_cancellations where provider_subscription_id = 'sub_6'), 1,
  'purgar a un cliente con suscripción la deja en la cola');

select * from finish();
rollback;
