-- =====================================================================
-- Coaches embajadores y libro de saldo (PR 6.6, migración
-- 20261207110000). Datos inventados; el proveedor no existe: la función
-- privada se llama a mano, como lo hará el 6.14.
--
-- P es la coach de "Paga" (plan de pago); S, su staff; C, su cliente.
-- Q es la coach de "Nueva" (gratis). M es cliente de Paga y dueño de
-- "Mgym". Z tiene "Z1" (y a mano también "Mgym"). W tiene "Vieja" (de hace 31 días).
-- R agota intentos. F es una coach nueva y limpia.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(84);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-paga@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-nueva@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'coach-mgym@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'coach-z@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'coach-vieja@example.test'),
  ('00000000-0000-4000-8000-0000000000a6', 'coach-rate@example.test'),
  ('00000000-0000-4000-8000-0000000000a7', 'coach-fresh@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-paga@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-paga@example.test');
select set_config('t.p',  '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.q',  '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.m',  '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
select set_config('t.z',  '{"sub":"00000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);
select set_config('t.w',  '{"sub":"00000000-0000-4000-8000-0000000000a5","role":"authenticated"}', true);
select set_config('t.r',  '{"sub":"00000000-0000-4000-8000-0000000000a6","role":"authenticated"}', true);
select set_config('t.f',  '{"sub":"00000000-0000-4000-8000-0000000000a7","role":"authenticated"}', true);
select set_config('t.s',  '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.c',  '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

-- Cuántas veces cambia un UPDATE/lo que sea y el saldo de un negocio en una moneda.
create function pg_temp.bal(p_tenant uuid, p_currency text) returns bigint language sql as $fn$
  select coalesce((select balance_cents from private.credit_balance(p_tenant) where currency = p_currency), 0);
$fn$;
grant execute on function pg_temp.bal(uuid, text) to public;

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select set_config('t.paga', public.create_tenant('Paga', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.q'), true);
select set_config('t.nueva', public.create_tenant('Nueva', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.z'), true);
select set_config('t.z1', public.create_tenant('Z1', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.w'), true);
select set_config('t.vieja', public.create_tenant('Vieja', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.r'), true);
select set_config('t.rate', public.create_tenant('Rate', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.f'), true);
select set_config('t.fresh', public.create_tenant('Fresh', 'test-terms')::text, true);

set local role postgres;
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.paga')::uuid and is_active and trial_days is null), true);
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.paga')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.m'), true);
select public.join_tenant_with_code(current_setting('t.code'));
-- M crea su negocio DESPUÉS de ser cliente de Paga; Z crea Z2 después de Z1.
select set_config('t.mgym', public.create_tenant('Mgym', 'test-terms')::text, true);

set local role postgres;
-- Paga es de pago; Vieja se creó hace 31 días.
update public.tenants set plan = 'pro' where id = current_setting('t.paga')::uuid;
update public.tenant_subscriptions set plan = 'pro', status = 'active'
where tenant_id = current_setting('t.paga')::uuid;
update public.tenants set created_at = now() - interval '31 days'
where id = current_setting('t.vieja')::uuid;
-- La app solo deja un negocio por dueño (create_tenant: already_owner), así que
-- Z, dueño de Z1 (anterior), pasa a serlo también de Mgym a mano: así se prueba
-- la regla "solo coaches que no tuvieran ya negocio" (defensiva).
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.mgym')::uuid, '00000000-0000-4000-8000-0000000000a4', 'owner');
update public.tenants set created_at = now() - interval '2 days'
where id = current_setting('t.z1')::uuid;

-- ----- 1. Permisos y flag apagado -----
set local role anon;
select throws_ok($$ select public.get_referral_overview(current_setting('t.paga')::uuid) $$,
  '42501', null, 'anon no ve nada');
select throws_ok($$ select public.claim_referral(current_setting('t.nueva')::uuid, 'AAAAAAAA') $$,
  '42501', null, 'ni reclama');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select throws_ok($$ select public.get_referral_overview(current_setting('t.paga')::uuid) $$,
  'P0001', 'referrals_disabled', 'con el flag apagado (por defecto) falla');
select throws_ok($$ select public.claim_referral(current_setting('t.paga')::uuid, 'AAAAAAAA') $$,
  'P0001', 'referrals_disabled', 'y reclamar también');

set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
select t, 'coach_referrals', true
from unnest(array[current_setting('t.paga')::uuid, current_setting('t.nueva')::uuid,
                  current_setting('t.mgym')::uuid,
                  current_setting('t.vieja')::uuid, current_setting('t.rate')::uuid,
                  current_setting('t.fresh')::uuid]) as t;

-- ----- 2. get_referral_overview: quién y qué -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok($$ select public.get_referral_overview(current_setting('t.paga')::uuid) $$,
  'P0001', 'not_allowed', 'el staff no puede');
select set_config('request.jwt.claims', current_setting('t.c'), true);
select throws_ok($$ select public.get_referral_overview(current_setting('t.paga')::uuid) $$,
  'P0001', 'not_allowed', 'un cliente tampoco');
select set_config('request.jwt.claims', current_setting('t.q'), true);
select throws_ok($$ select public.get_referral_overview(current_setting('t.paga')::uuid) $$,
  'P0001', 'not_allowed', 'ni la coach de otro negocio');
select is(public.get_referral_overview(current_setting('t.nueva')::uuid) -> 'code', 'null'::jsonb,
  'un negocio sin pago no tiene código');
select set_config('request.jwt.claims', current_setting('t.p'), true);
select set_config('t.refcode', public.get_referral_overview(current_setting('t.paga')::uuid) ->> 'code', true);
select is(char_length(current_setting('t.refcode')), 8, 'un negocio de pago recibe su código');
select is(public.get_referral_overview(current_setting('t.paga')::uuid) ->> 'code',
  current_setting('t.refcode'), 'y es el mismo al repetir');
select is(public.get_referral_overview(current_setting('t.paga')::uuid) -> 'balances', '[]'::jsonb,
  'sin saldo todavía');
select is((public.get_referral_overview(current_setting('t.paga')::uuid) ->> 'invited_count')::int, 0,
  'ni invitados');

-- ----- 3. claim_referral: lo que falla -----
select set_config('request.jwt.claims', current_setting('t.p'), true);
select throws_ok($$ select public.claim_referral(current_setting('t.nueva')::uuid, 'AAAAAAAA') $$,
  'P0001', 'not_allowed', 'solo el dueño del negocio que reclama');
select set_config('request.jwt.claims', current_setting('t.z'), true);
select throws_ok($$ select public.claim_referral(current_setting('t.z1')::uuid, 'AAAAAAAA') $$,
  'P0001', 'referrals_disabled', 'sin flag para ese negocio, falla');
select is(public.claim_referral(current_setting('t.mgym')::uuid, current_setting('t.refcode')) ->> 'status',
  'not_new_coach', 'quien ya tenía un negocio no cuenta');
select set_config('request.jwt.claims', current_setting('t.m'), true);
select is(public.claim_referral(current_setting('t.mgym')::uuid, current_setting('t.refcode')) ->> 'status',
  'inviter_is_member', 'siendo miembro del negocio que invita, no');
select set_config('request.jwt.claims', current_setting('t.w'), true);
select is(public.claim_referral(current_setting('t.vieja')::uuid, current_setting('t.refcode')) ->> 'status',
  'window_expired', 'pasados 30 días desde que creó el negocio, no');
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is(public.claim_referral(current_setting('t.paga')::uuid, 'AAAAAAAA') ->> 'status',
  'already_paid', 'un negocio que ya paga no puede');
select set_config('request.jwt.claims', current_setting('t.q'), true);
select is(public.claim_referral(current_setting('t.nueva')::uuid, 'ZZZZZZZZ') ->> 'status',
  'invalid_code', 'un código que no existe');
set local role postgres;
insert into private.referral_codes (tenant_id, code) values (current_setting('t.nueva')::uuid, 'MIPROPIO');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.q'), true);
select is(public.claim_referral(current_setting('t.nueva')::uuid, 'MIPROPIO') ->> 'status',
  'self_referral', 'el propio código, no');
set local role postgres;
delete from private.referral_codes where tenant_id = current_setting('t.nueva')::uuid;
-- Antes del primer pago: un aviso del proveedor ya visto lo impide.
insert into private.billing_events (event_id, event_type, tenant_id)
values ('evt_x', 'customer.subscription.created', current_setting('t.fresh')::uuid);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.f'), true);
select is(public.claim_referral(current_setting('t.fresh')::uuid, current_setting('t.refcode')) ->> 'status',
  'already_paid', 'con avisos de pago anteriores, no (billing_events)');
select is(public.get_referral_overview(current_setting('t.fresh')::uuid) ->> 'can_claim', 'false',
  'y la pantalla lo sabe: can_claim = false');
set local role postgres;
delete from private.billing_events where event_id = 'evt_x';

-- Tope de intentos.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.r'), true);
select is((select count(*)::int from generate_series(1, 10) g
           where public.claim_referral(current_setting('t.rate')::uuid, 'ZZZZZZZZ') ->> 'status' = 'invalid_code'),
  10, 'diez intentos con códigos malos...');
select is(public.claim_referral(current_setting('t.rate')::uuid, current_setting('t.refcode')) ->> 'status',
  'rate_limited', '...y el siguiente ya no se mira, aunque el código sea bueno');
select is(public.get_referral_overview(current_setting('t.rate')::uuid) ->> 'can_claim', 'false',
  'can_claim = false con el tope agotado');

-- ----- 4. claim_referral: lo que funciona -----
select set_config('request.jwt.claims', current_setting('t.f'), true);
select is(public.get_referral_overview(current_setting('t.fresh')::uuid) ->> 'can_claim', 'true',
  'una coach nueva, en plazo y sin pagar: can_claim = true');
select is(public.claim_referral(current_setting('t.fresh')::uuid,
                                '  ' || lower(current_setting('t.refcode')) || ' ') ->> 'status',
  'claimed', 'y reclamar funciona (sin importar mayúsculas ni espacios)');
select is(public.claim_referral(current_setting('t.fresh')::uuid, current_setting('t.refcode')) ->> 'status',
  'already_claimed', 'dos veces, no');
select is(public.get_referral_overview(current_setting('t.fresh')::uuid) ->> 'can_claim', 'false',
  'ya no puede reclamar');
select is(public.get_referral_overview(current_setting('t.fresh')::uuid) ->> 'claimed', 'true',
  'y lo sabe');
-- Nueva reclama también (la invitada que cobrará).
select set_config('request.jwt.claims', current_setting('t.q'), true);
select is(public.claim_referral(current_setting('t.nueva')::uuid, current_setting('t.refcode')) ->> 'status',
  'claimed', 'Nueva reclama el mismo código');

-- ----- 5. Lo que ve quien invitó -----
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is((public.get_referral_overview(current_setting('t.paga')::uuid) ->> 'invited_count')::int, 2,
  'dos negocios entraron con su código');
select is((public.get_referral_overview(current_setting('t.paga')::uuid)::text ~* (
             current_setting('t.nueva') || '|' || current_setting('t.fresh') || '|Nueva|Fresh')), false,
  'sin ids ni nombres de los invitados');

-- ----- 6. El libro: cobros -----
set local role postgres;
select is(private.record_referral_credit('p1', 'payment', 'ch_1', current_setting('t.nueva')::uuid,
                                         'EUR', 2900), 'credited',
  'un cobro de 2900 sin impuestos se apunta');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 580::bigint, 'y suma 580 (el 20 %)');
select is(private.record_referral_credit('p1', 'payment', 'ch_1', current_setting('t.nueva')::uuid,
                                         'EUR', 2900), 'duplicate', 'repetir el aviso no suma');
select is(private.record_referral_credit('p1b', 'payment', 'ch_1', current_setting('t.nueva')::uuid,
                                         'EUR', 2900), 'duplicate_charge',
  'ni el mismo cobro con otro aviso');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 580::bigint, 'el saldo sigue igual');
select is(private.record_referral_credit('p2', 'payment', 'ch_2', current_setting('t.nueva')::uuid,
                                         'EUR', 3509, 609), 'credited',
  'con impuestos (609) solo cuenta lo cobrado sin ellos');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 1160::bigint, 'otros 580');
select is(private.record_referral_credit('p3', 'payment', 'ch_3', current_setting('t.nueva')::uuid,
                                         'EUR', 2900, 0, 900), 'credited',
  'con 900 pagados con saldo, tampoco cuentan');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 1560::bigint, 'suma 400');

-- ----- 7. Reembolsos y contracargos -----
select is(private.record_referral_credit('r1', 'refund', 'ch_1', null, 'EUR', 1000), 'reversed',
  'un reembolso parcial resta su 20 %');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 1360::bigint, '200 menos');
select is(private.record_referral_credit('r1', 'refund', 'ch_1', null, 'EUR', 1000), 'duplicate',
  'repetido, no resta otra vez');
select is(private.record_referral_credit('r2', 'refund', 'ch_1', null, 'EUR', 5000), 'reversed',
  'un reembolso enorme...');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 980::bigint,
  '...solo resta lo que ese cobro abonó (380, no 1000)');
select is(private.record_referral_credit('r3', 'refund', 'ch_1', null, 'EUR', 100), 'nothing_to_reverse',
  'y ya no hay más que restar de ese cobro');
select is(private.record_referral_credit('d1', 'dispute', 'ch_2', null, 'EUR', 2900), 'reversed',
  'un contracargo resta igual');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 400::bigint, 'y el saldo queda en 400');
select is((select reason from private.credit_entries where event_id = 'd1'), 'referral_dispute',
  'con su motivo');

-- Un cobro que no sumó (quien invita no estaba de pago) no resta nada.
update public.tenants set plan = 'free' where id = current_setting('t.paga')::uuid;
update public.tenant_subscriptions set status = 'canceled' where tenant_id = current_setting('t.paga')::uuid;
select is(private.record_referral_credit('p4', 'payment', 'ch_4', current_setting('t.nueva')::uuid,
                                         'EUR', 2900), 'inviter_not_paying',
  'sin plan de pago de quien invita en ese momento, no suma');
select is(private.record_referral_credit('r4', 'refund', 'ch_4', null, 'EUR', 2900), 'no_credit',
  'y su reembolso no resta');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 400::bigint, 'el saldo no se mueve');
update public.tenants set plan = 'pro' where id = current_setting('t.paga')::uuid;
update public.tenant_subscriptions set status = 'active' where tenant_id = current_setting('t.paga')::uuid;

-- El reembolso que llega antes que su cobro acaba igual.
select is(private.record_referral_credit('r5', 'refund', 'ch_5', null, 'EUR', 1000), 'pending',
  'un reembolso de un cobro que aún no llegó se guarda');
select is(private.record_referral_credit('p5', 'payment', 'ch_5', current_setting('t.nueva')::uuid,
                                         'EUR', 2900), 'credited', 'llega el cobro...');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 780::bigint,
  '...y se aplica el reembolso: +580 -200');
select is((select count(*)::int from private.referral_pending_refunds), 0, 'sin pendientes');
select private.record_referral_credit('p6', 'payment', 'ch_6', current_setting('t.nueva')::uuid, 'EUR', 2900);
select private.record_referral_credit('r6', 'refund', 'ch_6', null, 'EUR', 1000);
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 1160::bigint,
  'en orden normal, el mismo resultado (+380)');

-- ----- 8. Doce meses desde el primer cobro, flag y monedas -----
select is(private.record_referral_credit('p7', 'payment', 'ch_7', current_setting('t.nueva')::uuid, 'EUR', 2900,
            0, 0, (select first_paid_at from private.referrals where invitee_tenant_id = current_setting('t.nueva')::uuid)
                   + interval '11 months'), 'credited', 'el mes 12 todavía suma');
select is(private.record_referral_credit('p8', 'payment', 'ch_8', current_setting('t.nueva')::uuid, 'EUR', 2900,
            0, 0, (select first_paid_at from private.referrals where invitee_tenant_id = current_setting('t.nueva')::uuid)
                   + interval '12 months'), 'out_of_window', 'el mes 13 no');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), 1740::bigint, 'y el saldo solo recoge el 12');
select is(private.record_referral_credit('p9', 'payment', 'ch_9', current_setting('t.nueva')::uuid, 'USD', 1000),
  'credited', 'una segunda moneda...');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'USD') || '/' || pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'),
  '200/1740', '...lleva su propio saldo');
update public.tenant_features set enabled = false
where tenant_id = current_setting('t.paga')::uuid and feature_key = 'coach_referrals';
select is(private.record_referral_credit('p10', 'payment', 'ch_10', current_setting('t.nueva')::uuid, 'EUR', 2900),
  'flag_off', 'con el flag apagado de quien invita, nada suma');
update public.tenant_features set enabled = true
where tenant_id = current_setting('t.paga')::uuid and feature_key = 'coach_referrals';
select is(private.record_referral_credit('p11', 'payment', 'ch_11', current_setting('t.mgym')::uuid, 'EUR', 2900),
  'no_referral', 'un negocio que no vino con código no suma a nadie');
select throws_ok($$ select private.record_referral_credit('x', 'cobro', 'ch', null, 'EUR', 1) $$,
  'P0001', 'invalid_kind', 'un tipo raro falla');
select throws_ok($$ select private.record_referral_credit('x', 'payment', 'ch', null, 'EUR', -1) $$,
  'P0001', 'invalid_amount', 'y un importe negativo');

-- ----- 9. Lo que ve el dueño del saldo, y lo que nadie más ve -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is((select jsonb_agg(b -> 'currency' order by b ->> 'currency')
           from jsonb_array_elements(public.get_referral_overview(current_setting('t.paga')::uuid) -> 'balances') b),
  '["EUR", "USD"]'::jsonb, 'get_referral_overview da el saldo por moneda');
select ok(jsonb_array_length(public.get_referral_overview(current_setting('t.paga')::uuid) -> 'entries') > 5,
  'y los últimos apuntes');
select is(public.get_referral_overview(current_setting('t.paga')::uuid)::text ~* current_setting('t.nueva'), false,
  'sin ids de los invitados, ni en los apuntes');
select set_config('request.jwt.claims', current_setting('t.q'), true);
select is(public.get_referral_overview(current_setting('t.nueva')::uuid) -> 'balances', '[]'::jsonb,
  'otro negocio no ve el saldo de Paga');
select throws_ok($$ select private.record_referral_credit('z', 'payment', 'ch_z', null, 'EUR', 1) $$,
  '42501', null, 'authenticated no puede llamar a la función privada');
select throws_ok($$ insert into private.credit_entries (tenant_id, currency, amount_cents, reason, source_charge_id, event_id)
                    values (current_setting('t.nueva')::uuid, 'EUR', 99999, 'referral_payment', 'ch', 'ev') $$,
  '42501', null, 'ni escribir saldo');
select throws_ok($$ select count(*) from private.credit_entries $$,
  '42501', null, 'ni leer el libro');
select throws_ok($$ select count(*) from private.referrals $$,
  '42501', null, 'ni las invitaciones');
select throws_ok($$ select count(*) from private.referral_codes $$,
  '42501', null, 'ni los códigos');

-- ----- 10. Borrar negocios no destruye la prueba de un cobro -----
set local role postgres;
select set_config('t.bal0', pg_temp.bal(current_setting('t.paga')::uuid, 'EUR')::text, true);
select is(private.record_referral_credit('pdel', 'payment', 'ch_del', current_setting('t.nueva')::uuid,
                                         'EUR', 1000), 'credited', 'un cobro nuevo del invitado se apunta');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), current_setting('t.bal0')::bigint + 200,
  'y suma 200');
delete from public.tenants where id = current_setting('t.nueva')::uuid;
select is((select count(*)::int from public.tenants where id = current_setting('t.nueva')::uuid), 0,
  'el negocio invitado se borra');
select is((select credited_cents from private.referral_charges where charge_id = 'ch_del'), 200,
  'el cobro sigue, sin negocio invitado');
select is(private.record_referral_credit('rdel', 'refund', 'ch_del', null, 'EUR', 500), 'reversed',
  'un reembolso posterior se resta igualmente');
select is(pg_temp.bal(current_setting('t.paga')::uuid, 'EUR'), current_setting('t.bal0')::bigint + 100,
  'del saldo del que invitó (100 menos)');
select is((select count(*)::int from private.referral_pending_refunds where charge_id = 'ch_del'), 0,
  'y no queda en pendientes');

select * from finish();
rollback;
