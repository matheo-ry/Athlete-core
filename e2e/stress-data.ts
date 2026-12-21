import { runLocalSql } from './local-sql';

// Datos inventados a lo grande (D-375-3): los nombres y las notas más largos que admite la
// base, con tildes, emojis y palabras sin espacios, que son los que rompen una pantalla.

const fill = (start: string, length: number, piece: string) =>
  Array.from(start + piece.repeat(length))
    .slice(0, length)
    .join('');

export const STRESS = {
  business: fill('Gimnasio Ñandú 💪 ', 40, 'Entrénamientoextremo'),
  client: fill('María-Ángeles 🏋️ ', 80, 'Fernándezdelaespañolísima'),
  program: fill('', 80, 'Hipertrofiaavanzadísima'),
  block: fill('Acumulación 🔥 ', 40, 'progresiva'),
  day: fill('', 40, 'Empujeytirónpesado'),
  subtitle: fill('Pecho, hombro y tríceps 🚀 ', 60, 'con énfasis '),
  place: fill('', 20, 'Polideportivo'),
  exercise: fill('', 80, 'Pressinclinadoconmancuernas'),
  otherExercise: fill('Extensión de tríceps 😅 ', 80, 'en polea alta con cuerda '),
  note: fill('Ojo 👀 https://example.com/', 500, 'técnica-muy-estricta'),
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * La plantilla de ese negocio, su copia para el cliente y tres entrenos cerrados con récords.
 * Devuelve el id de la plantilla.
 */
export function seedStress(tenantId: string, clientId: string): string {
  if (!UUID.test(tenantId) || !UUID.test(clientId)) {
    throw new Error('Not a uuid');
  }
  const t = `'${tenantId}'`;
  const c = `'${clientId}'`;
  runLocalSql(
    `update public.profiles set display_name = ${quote(STRESS.client)} where user_id = ${c};
     insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
       values (${t}, ${c}, now(), '2026-11-draft');
     insert into public.exercises (tenant_id, name, measurement, instructions)
       values (${t}, ${quote(STRESS.exercise)}, 'weight_reps', ${quote(STRESS.note)}),
              (${t}, ${quote(STRESS.otherExercise)}, 'weight_reps', null);
     with pr as (
       insert into public.programs (tenant_id, name) values (${t}, ${quote(STRESS.program)})
       returning id
     ), bl as (
       insert into public.program_blocks (tenant_id, program_id, position, cycle_days, name)
       select ${t}, pr.id, 1, 7, ${quote(STRESS.block)} from pr returning id, program_id
     ), dy as (
       insert into public.program_days
         (tenant_id, program_id, block_id, day_number, kind, name, subtitle, place)
       select ${t}, bl.program_id, bl.id, n, 'training', ${quote(STRESS.day)},
              ${quote(STRESS.subtitle)}, ${quote(STRESS.place)}
       from bl, generate_series(1, 3) as n returning id, program_id
     ), de as (
       insert into public.program_day_exercises
         (tenant_id, program_id, day_id, position, exercise_id, rest_seconds, note)
       select ${t}, dy.program_id, dy.id, row_number() over (partition by dy.id order by e.name),
              e.id, 90, ${quote(STRESS.note)}
       from dy, public.exercises e
       where e.tenant_id = ${t} and e.name in (${quote(STRESS.exercise)}, ${quote(STRESS.otherExercise)})
       returning id, program_id
     )
     insert into public.program_sets
       (tenant_id, program_id, day_exercise_id, position, reps_min, reps_max, target_load_kg)
     select ${t}, de.program_id, de.id, n, 8, 12, 102.5 from de, generate_series(1, 3) as n`,
  );
  const templateId = runLocalSql(
    `select id from public.programs where tenant_id = ${t} and client_id is null`,
  ).trim();
  runLocalSql(
    `select private.copy_program(p.tenant_id, p.id, p.name, ${c}, current_date - 21, 'list', p.created_by)
     from public.programs p where p.id = '${templateId}'`,
  );
  // Un entreno por semana, cada uno con más peso: historial, gráfica y récords.
  for (const [week, weight] of [100, 110, 122.5].entries()) {
    const day = `current_date - ${String(14 - week * 5)}`;
    runLocalSql(
      `with w as (
         insert into public.workouts (id, tenant_id, client_id, program_id, block_id, program_day_id,
           day_number, performed_on, started_at, last_changed_at, closed_at, close_reason, note)
         select gen_random_uuid(), ${t}, ${c}, p.id, d.block_id, d.id, d.day_number, ${day},
           ${day} + time '10:00', ${day} + time '11:00', ${day} + time '11:00', 'completed',
           ${quote(STRESS.note)}
         from public.programs p join public.program_days d on d.program_id = p.id
         where p.tenant_id = ${t} and p.client_id = ${c} and d.day_number = ${String(week + 1)}
         returning id, program_day_id
       ), we as (
         insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id,
           program_day_exercise_id, coach_note, day_note, changed_at)
         select gen_random_uuid(), ${t}, w.id, de.position, de.exercise_id, de.id, de.note,
           ${quote(STRESS.note)}, now()
         from w join public.program_day_exercises de on de.day_id = w.program_day_id
         returning id, workout_id
       )
       insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
         weight_kg, reps, recorded_at)
       select gen_random_uuid(), ${t}, we.workout_id, we.id, n, ${String(weight)}, 10, now()
       from we, generate_series(1, 3) as n`,
    );
  }
  return templateId;
}
