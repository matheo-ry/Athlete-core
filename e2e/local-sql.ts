import { execFileSync } from 'node:child_process';

// SQL directo contra la base de datos LOCAL (el contenedor de `supabase start`),
// para preparar casos que la app no puede provocar: por ejemplo, que una prueba
// gratuita caduque sin esperar 7 días (PR 5.8). Nunca contra staging ni
// producción: solo existe el contenedor local.

const DB_CONTAINER = 'supabase_db_athlete-core';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Ejecuta SQL como postgres en la base local. Falla si el SQL falla. */
export function runLocalSql(sql: string): string {
  return execFileSync(
    'docker',
    [
      'exec',
      DB_CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-tAq',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { encoding: 'utf8' },
  );
}

function checkUuid(value: string): string {
  if (!UUID.test(value)) {
    throw new Error(`Not a uuid: ${value}`);
  }
  return value;
}

/** Caduca la prueba de un usuario en un negocio: acabó ayer. */
export function expireTrial(tenantId: string, userId: string): void {
  runLocalSql(
    `update public.tenant_members set trial_ends_at = now() - interval '1 day'
     where tenant_id = '${checkUuid(tenantId)}' and user_id = '${checkUuid(userId)}'`,
  );
}

/**
 * Un entreno inventado de ese usuario en ese negocio, con su rutina y una
 * serie (como lo dejaría la app al subirlo). Devuelve el id del entreno.
 */
export function insertWorkout(tenantId: string, userId: string): string {
  const tenant = checkUuid(tenantId);
  const user = checkUuid(userId);
  return runLocalSql(
    `with ex as (
       insert into public.exercises (tenant_id, name, measurement)
       values ('${tenant}', 'Sentadilla E2E', 'weight_reps') returning id
     ), pr as (
       insert into public.programs (tenant_id, name, client_id, starts_on)
       values ('${tenant}', 'Rutina E2E', '${user}', current_date) returning id
     ), w as (
       insert into public.workouts (id, tenant_id, client_id, program_id, day_number, performed_on,
                                    started_at, last_changed_at, closed_at, close_reason)
       select gen_random_uuid(), '${tenant}', '${user}', pr.id, 1, current_date,
              now() - interval '1 hour', now(), now(), 'completed'
       from pr returning id
     ), we as (
       insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
       select gen_random_uuid(), '${tenant}', w.id, 1, ex.id, now() from w, ex
       returning id, workout_id
     )
     insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                      weight_kg, reps, recorded_at)
     select gen_random_uuid(), '${tenant}', we.workout_id, we.id, 1, 60, 8, now() from we
     returning workout_id`,
  ).trim();
}

/** Cambia el estado de un negocio (PR 5.2), como lo dejaría un aviso del proveedor. */
export function setTenantStatus(
  tenantId: string,
  status: 'active' | 'past_due' | 'suspended' | 'canceled',
): void {
  runLocalSql(`update public.tenants set status = '${status}' where id = '${checkUuid(tenantId)}'`);
}

/**
 * Pone el ejercicio de `insertWorkout` en la rutina del cliente (un bloque, un día y el
 * ejercicio). Un cliente solo lee los ejercicios de sus rutinas (RLS), y sin la ficha del
 * ejercicio no hay tarjeta de récord (PR 6.1, D-6.1-2).
 */
export function addWorkoutExerciseToProgram(tenantId: string, userId: string): void {
  const tenant = checkUuid(tenantId);
  const user = checkUuid(userId);
  runLocalSql(
    `with pr as (
       select id from public.programs
       where tenant_id = '${tenant}' and client_id = '${user}' limit 1
     ), bl as (
       insert into public.program_blocks (tenant_id, program_id, position, cycle_days)
       select '${tenant}', pr.id, 1, 7 from pr returning id, program_id
     ), dy as (
       insert into public.program_days (tenant_id, program_id, block_id, day_number, kind)
       select '${tenant}', bl.program_id, bl.id, 1, 'training' from bl returning id, program_id
     )
     insert into public.program_day_exercises (tenant_id, program_id, day_id, position, exercise_id)
     select '${tenant}', dy.program_id, dy.id, 1, ex.id
     from dy, public.exercises ex
     where ex.tenant_id = '${tenant}' and ex.name = 'Sentadilla E2E'`,
  );
}

/** Enciende el flag `client_payments` en un negocio (PR 6.9). */
export function enableClientPayments(tenantId: string): void {
  runLocalSql(
    `insert into public.tenant_features (tenant_id, feature_key, enabled)
     values ('${checkUuid(tenantId)}', 'client_payments', true)
     on conflict (tenant_id, feature_key) do update set enabled = true`,
  );
}

/** Enciende o apaga "bloquear a quien no paga" del negocio (PR 6.9). */
export function setBlockUnpaid(tenantId: string, value: boolean): void {
  runLocalSql(
    `update public.tenants set client_payments_block_unpaid = ${value ? 'true' : 'false'}
     where id = '${checkUuid(tenantId)}'`,
  );
}

/**
 * Le pone una cuota inventada a un cliente y su estado de pago, como lo dejaría el
 * proveedor (PR 6.9). La primera vez crea la cuota del negocio.
 */
export function setClientPayment(
  tenantId: string,
  clientId: string,
  status: 'none' | 'active' | 'past_due' | 'unpaid',
): void {
  const tenant = checkUuid(tenantId);
  const client = checkUuid(clientId);
  runLocalSql(
    `with fee as (
       insert into public.client_fees (tenant_id, name, amount_cents, currency)
       select '${tenant}', 'Mensual E2E', 4000, 'EUR'
       where not exists (select 1 from public.client_fees where tenant_id = '${tenant}')
       returning id
     ), any_fee as (
       select id from fee union all select id from public.client_fees where tenant_id = '${tenant}'
     )
     insert into public.client_subscriptions (tenant_id, client_id, fee_id, status)
     select '${tenant}', '${client}', (select id from any_fee limit 1), '${status}'
     on conflict (tenant_id, client_id) do update set status = excluded.status`,
  );
}

/** Enciende un flag para un negocio (como lo haría el propietario con `tenant_features`). */
export function enableFeature(tenantId: string, featureKey: string): void {
  if (!/^[a-z_]+$/.test(featureKey)) {
    throw new Error(`Not a feature key: ${featureKey}`);
  }
  runLocalSql(
    `insert into public.tenant_features (tenant_id, feature_key, enabled)
     values ('${checkUuid(tenantId)}', '${featureKey}', true)
     on conflict (tenant_id, feature_key) do update set enabled = true`,
  );
}

/** Pasa un negocio al plan starter, de pago, sin proveedor (como el seed de Norte Strength). */
export function makeTenantPaying(tenantId: string): void {
  const tenant = checkUuid(tenantId);
  runLocalSql(
    `select private.apply_subscription_change(
       p_event_id         => 'e2e-paying-${tenant}',
       p_event_type       => 'manual.plan_changed',
       p_tenant_id        => '${tenant}',
       p_plan             => 'starter',
       p_status           => 'active',
       p_billing_interval => 'month',
       p_currency         => 'EUR',
       p_provider         => 'manual'
     )`,
  );
}

/** Pone un nombre inventado a una cuenta, para distinguirlas en las listas. */
export function setDisplayName(userId: string, name: string): void {
  if (!/^[A-Za-z ]{1,40}$/.test(name)) {
    throw new Error(`Not a safe name: ${name}`);
  }
  runLocalSql(
    `update public.profiles set display_name = '${name}' where user_id = '${checkUuid(userId)}'`,
  );
}
