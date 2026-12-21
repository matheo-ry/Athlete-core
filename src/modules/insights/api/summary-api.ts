import { z } from 'zod';

import { getSupabaseClient } from '@/core/supabase';
import { fetchAllPages } from '@/modules/programs';
import { rawWorkoutSchema } from '@/modules/progress';

import type { SummaryWorkout } from '../model/summary-types';

// Los entrenos que lee el resumen del cliente (D-fase7-10). Son los mismos que lee
// `progress` más la nota del entreno (`workouts.note`), que `RawWorkout` no trae.

const WORKOUT_COLUMNS =
  'id, performed_on, started_at, closed_at, day_number, program_id, note, ' +
  'programs(id, name), ' +
  'workout_exercises(' +
  'id, exercise_id, replaces_exercise_id, day_note, is_skipped, position, ' +
  'workout_sets(id, set_number, side, weight_kg, reps, duration_seconds, distance_meters, intensity_type, intensity_value, is_warmup, is_done, recorded_at)' +
  ')';

const summaryWorkoutSchema = rawWorkoutSchema.extend({ note: z.string().nullable().optional() });

/**
 * Todos los entrenos de un cliente, por páginas: la API corta cada respuesta en 1000
 * filas sin avisar y la racha máxima necesita todo el historial. El orden lleva el `id`
 * de desempate para que las páginas no se pisen. El RLS limita al coach a sus clientes.
 */
export async function fetchSummaryWorkouts(
  tenantId: string,
  clientId: string,
): Promise<SummaryWorkout[]> {
  const supabase = getSupabaseClient();
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('workouts')
        .select(WORKOUT_COLUMNS)
        .eq('tenant_id', tenantId)
        .eq('client_id', clientId)
        .order('performed_on', { ascending: true })
        .order('started_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Could not load client workouts for the summary',
  );
  return z.array(summaryWorkoutSchema).parse(rows);
}
