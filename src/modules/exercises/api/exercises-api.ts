import { logger } from '@/core/lib';
import { getSupabaseClient } from '@/core/supabase';

import type { ExerciseInput } from '../model/exercise-form';
import { parseExercise, parseExercises } from '../model/exercise-schema';
import type { Exercise } from '../model/exercise-schema';

// Único archivo del módulo que habla con la base de datos. El RLS solo deja
// ver los ejercicios de los negocios donde el usuario es owner o staff; el
// filtro por negocio elige el espacio activo entre ellos.
const COLUMNS =
  'id, name, library_key, muscle_group, equipment, measurement, is_unilateral, instructions, ' +
  'video_url, archived_at, ' +
  'exercise_library(name_en, name_es, measurement, is_unilateral, muscle_group, equipment)';

/** Filas por página: igual que el tope de la API (`max_rows` = 1000). */
const PAGE_SIZE = 1000;

/**
 * Todos los ejercicios del negocio, activos y archivados (la búsqueda va en la app, D-073).
 * La API corta cada respuesta en 1.000 filas sin avisar y el negocio puede tener más con los
 * archivados: se lee por páginas, con un orden estable (desempate por `id`).
 */
export async function fetchExercises(tenantId: string): Promise<Exercise[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await getSupabaseClient()
      .from('exercises')
      .select(COLUMNS)
      .eq('tenant_id', tenantId)
      // Primero los activos, luego los archivados.
      .order('archived_at', { ascending: false, nullsFirst: true })
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error !== null) {
      // El registro lo hace la caché de TanStack Query (app/query-client.ts).
      throw new Error(`Could not load exercises: ${error.code}`);
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return parseExercises(rows);
    }
  }
}

export type SaveExerciseResult =
  { status: 'saved'; exercise: Exercise } | { status: 'limit_reached' | 'in_use' | 'error' };

function toColumns(input: ExerciseInput) {
  return {
    name: input.name,
    measurement: input.measurement,
    is_unilateral: input.isUnilateral,
    muscle_group: input.muscleGroup,
    equipment: input.equipment,
    instructions: input.instructions,
    video_url: input.videoUrl,
  };
}

function toResult(
  data: unknown,
  error: { code: string; message: string } | null,
  action: string,
): SaveExerciseResult {
  if (error === null) {
    return { status: 'saved', exercise: parseExercise(data) };
  }
  // El tope de 1.000 sin archivar (D-086) lo pone un trigger de la migración 8.
  if (error.message === 'exercise_limit_reached') {
    return { status: 'limit_reached' };
  }
  // La forma de medir de un ejercicio que está en una rutina no cambia (D-072,
  // migración 12). Pasa, por ejemplo, al restaurar el original.
  if (error.message === 'exercise_in_use') {
    return { status: 'in_use' };
  }
  logger.error('Could not save exercise', { action, code: error.code });
  return { status: 'error' };
}

/** Un ejercicio propio nuevo. `created_by` lo exige el RLS: tiene que ser quien lo crea. */
export async function createExercise(
  tenantId: string,
  userId: string,
  input: ExerciseInput,
): Promise<SaveExerciseResult> {
  const { data, error } = await getSupabaseClient()
    .from('exercises')
    .insert({ ...toColumns(input), tenant_id: tenantId, created_by: userId })
    .select(COLUMNS)
    .single();
  return toResult(data, error, 'create');
}

/** Cambiar un ejercicio del negocio, venga o no del catálogo (D-071). */
export async function updateExercise(
  id: string,
  input: ExerciseInput,
): Promise<SaveExerciseResult> {
  const { data, error } = await getSupabaseClient()
    .from('exercises')
    .update(toColumns(input))
    .eq('id', id)
    .select(COLUMNS)
    .single();
  return toResult(data, error, 'update');
}

/**
 * Archivar o recuperar (D-073). Nunca se borra. Recuperar pasa por el tope de
 * 1.000 sin archivar (D-086).
 */
export async function setExerciseArchived(
  id: string,
  archived: boolean,
): Promise<SaveExerciseResult> {
  const { data, error } = await getSupabaseClient()
    .from('exercises')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  return toResult(data, error, archived ? 'archive' : 'unarchive');
}

/**
 * Si el ejercicio se usa en alguna rutina o en algún entreno (D-072): entonces su forma de
 * medir y "unilateral" no cambian. Mira lo mismo que el trigger de la base de datos:
 * `program_day_exercises` y `workout_exercises` (como ejercicio hecho o como el que se cambió).
 * Solo cuenta, sin traer ninguna fila.
 */
export async function isExerciseInUse(exerciseId: string): Promise<boolean> {
  const client = getSupabaseClient();
  const [inPrograms, inWorkouts] = await Promise.all([
    client
      .from('program_day_exercises')
      .select('id', { count: 'exact', head: true })
      .eq('exercise_id', exerciseId),
    client
      .from('workout_exercises')
      .select('id', { count: 'exact', head: true })
      .or(`exercise_id.eq.${exerciseId},replaces_exercise_id.eq.${exerciseId}`),
  ]);
  const failed = inPrograms.error ?? inWorkouts.error;
  if (failed !== null) {
    throw new Error(`Could not check exercise use: ${failed.code}`);
  }
  return (inPrograms.count ?? 0) + (inWorkouts.count ?? 0) > 0;
}
