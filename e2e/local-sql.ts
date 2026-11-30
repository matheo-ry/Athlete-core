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
