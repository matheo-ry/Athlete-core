import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { useFeature } from '@/core/flags';
import { useLanguage } from '@/core/i18n';
import { errorName, logger } from '@/core/lib';
import { getSupabaseClient } from '@/core/supabase';
import { useTenancy } from '@/core/tenancy';

import { daysBetween } from '../model/calendar';
import { ALERTS_WINDOW_WEEKS } from '../model/coach-alerts';
import type { ClientWorkoutAlerts } from '../model/coach-alerts';
import { IN_BATCH_SIZE, chunk, fetchAllPages } from './fetch-all-pages';

/** Cuántos días de entrenos leen los avisos (12 semanas, D-fase7-9). */
export const ALERTS_WINDOW_DAYS = ALERTS_WINDOW_WEEKS * 7;

export function workoutAlertsQueryKey(tenantId: string | null) {
  return ['programs', 'workout-alerts', tenantId] as const;
}

const workoutRowSchema = z.object({
  id: z.string(),
  client_id: z.string(),
  performed_on: z.string(),
});

const replacementWorkoutRelationSchema = z
  .union([
    z.object({ client_id: z.string(), performed_on: z.string() }),
    z.array(z.object({ client_id: z.string(), performed_on: z.string() })),
  ])
  .nullable()
  .optional();

const replacementRowSchema = z.object({
  workout_id: z.string(),
  replaces_exercise_id: z.string().nullable(),
  workouts: replacementWorkoutRelationSchema,
});

const libraryRelationSchema = z
  .union([
    z.object({ name_es: z.string().nullable(), name_en: z.string().nullable() }),
    z.array(z.object({ name_es: z.string().nullable(), name_en: z.string().nullable() })),
  ])
  .nullable()
  .optional();

const exerciseRowSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  exercise_library: libraryRelationSchema,
});

/**
 * Resta días a una fecha YYYY-MM-DD. Con aritmética en UTC: `new Date('YYYY-MM-DD')`
 * es la medianoche UTC y, leída en hora local, en América cae en el día anterior.
 */
export function daysAgo(dateStr: string, days: number): string {
  const [year = 1970, month = 1, day = 1] = dateStr
    .slice(0, 10)
    .split('-')
    .map((part) => Number(part));
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

/**
 * Clientes con algún entreno cerrado MÁS VIEJO que la ventana. Lo calcula la base de
 * datos (`clients_trained_before`, una fila por cliente, con el RLS del coach): sin tope
 * de filas, así un cliente con años de historial no deja fuera a los demás, y sin listas
 * de ids en la URL.
 */
async function fetchTrainedBefore(tenantId: string, windowStart: string): Promise<Set<string>> {
  const { data, error } = await getSupabaseClient().rpc('clients_trained_before', {
    p_tenant: tenantId,
    p_before: windowStart,
  });
  if (error !== null) {
    throw new Error(`Could not load older client workouts for alerts: ${error.code}`);
  }
  return new Set(z.array(z.string()).parse(data ?? []));
}

export async function fetchWorkoutAlertData(
  tenantId: string,
  today: string,
  language: string,
  clientIds: readonly string[] = [],
  options: { includeTrainedBefore?: boolean } = {},
): Promise<Map<string, ClientWorkoutAlerts>> {
  const supabase = getSupabaseClient();
  const resultMap = new Map<string, ClientWorkoutAlerts>();

  // 1. Entrenos cerrados de las últimas 12 semanas (D-fase7-9): no todo el historial.
  const windowStart = daysAgo(today, ALERTS_WINDOW_DAYS);
  // Por páginas: la API corta en 1000 filas y, sin esto, se perderían los entrenos más viejos.
  const workouts = await fetchAllPages(
    (from, to) =>
      supabase
        .from('workouts')
        .select('id, client_id, performed_on')
        .eq('tenant_id', tenantId)
        .not('closed_at', 'is', null)
        .gte('performed_on', windowStart)
        .order('performed_on', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
    'Could not load client workouts for alerts',
  );

  const parsedWorkouts = z.array(workoutRowSchema).parse(workouts);

  // El último entreno de cada cliente (vienen del más nuevo al más viejo) y sus fechas.
  for (const w of parsedWorkouts) {
    const existing = resultMap.get(w.client_id);
    if (existing === undefined) {
      resultMap.set(w.client_id, {
        daysSinceLastWorkout: daysBetween(w.performed_on, today),
        exerciseReplacement: null,
        workoutDates: [w.performed_on],
      });
    } else {
      existing.workoutDates = [...(existing.workoutDates ?? []), w.performed_on];
    }
  }

  // Quien no entrenó en la ventana pero sí antes: "más de 12 semanas". Es un aviso de la
  // Fase 7: solo con el flag `insights` encendido (D-fase7-4) y solo de los clientes dados.
  if (options.includeTrainedBefore === true) {
    const wanted = new Set(clientIds.filter((id) => !resultMap.has(id)));
    if (wanted.size > 0) {
      for (const clientId of await fetchTrainedBefore(tenantId, windowStart)) {
        if (wanted.has(clientId)) {
          resultMap.set(clientId, {
            daysSinceLastWorkout: null,
            exerciseReplacement: null,
            workoutDates: [],
            trainedBefore: true,
          });
        }
      }
    }
  }

  // 2. Ejercicios cambiados 3 veces en 4 semanas (28 días)
  const fourWeeksAgo = daysAgo(today, 28);
  // Por páginas y con orden estable: con muchos clientes pasa de las 1000 filas.
  const replacements = await fetchAllPages(
    (from, to) =>
      supabase
        .from('workout_exercises')
        .select(
          `
      workout_id,
      replaces_exercise_id,
      workouts!inner ( client_id, performed_on )
    `,
        )
        .eq('tenant_id', tenantId)
        .not('replaces_exercise_id', 'is', null)
        .gte('workouts.performed_on', fourWeeksAgo)
        .order('id', { ascending: true })
        .range(from, to),
    'Could not load exercise replacements for alerts',
  );

  const parsedReplacements = z.array(replacementRowSchema).parse(replacements);

  const replacedExerciseIds = [
    ...new Set(
      parsedReplacements
        .map((r) => r.replaces_exercise_id)
        .filter((id): id is string => id !== null),
    ),
  ];

  const exerciseNames = new Map<string, string>();
  // En lotes: cientos de ids en un solo `.in()` pasan del largo que admite la URL.
  for (const ids of chunk(replacedExerciseIds, IN_BATCH_SIZE)) {
    const { data: exRows, error: exError } = await supabase
      .from('exercises')
      .select('id, name, exercise_library ( name_es, name_en )')
      .in('id', ids);
    if (exError !== null) {
      // Sin nombres el aviso sigue saliendo, con el texto de respaldo traducido.
      logger.warn('Could not load exercise names for alerts', {
        errorName: errorName(exError),
        code: exError.code,
      });
      continue;
    }

    for (const row of z.array(exerciseRowSchema).parse(exRows ?? [])) {
      const lib = Array.isArray(row.exercise_library)
        ? row.exercise_library[0]
        : row.exercise_library;
      const libName = language === 'es' ? lib?.name_es : lib?.name_en;
      const name = row.name || libName;
      if (name) exerciseNames.set(row.id, name);
    }
  }

  // Contar cuántos entrenos distintos cambiaron cada ejercicio por cliente
  const clientExerciseCounts = new Map<string, Map<string, Set<string>>>();
  for (const r of parsedReplacements) {
    const rawWorkout = Array.isArray(r.workouts) ? r.workouts[0] : r.workouts;
    const clientId = rawWorkout?.client_id;
    const exId = r.replaces_exercise_id;
    if (!clientId || !exId) continue;

    let exMap = clientExerciseCounts.get(clientId);
    if (!exMap) {
      exMap = new Map();
      clientExerciseCounts.set(clientId, exMap);
    }
    let workoutSet = exMap.get(exId);
    if (!workoutSet) {
      workoutSet = new Set();
      exMap.set(exId, workoutSet);
    }
    workoutSet.add(r.workout_id);
  }

  for (const [clientId, exMap] of clientExerciseCounts) {
    for (const [exId, workoutSet] of exMap) {
      if (workoutSet.size >= 3) {
        // Sin nombre, la pantalla pone un texto traducido (no se escribe uno aquí).
        const exName = exerciseNames.get(exId) ?? null;
        const existing = resultMap.get(clientId) ?? {
          daysSinceLastWorkout: null,
          exerciseReplacement: null,
        };
        existing.exerciseReplacement = {
          exerciseName: exName,
          times: workoutSet.size,
        };
        resultMap.set(clientId, existing);
        break; // Un aviso de cambio de ejercicio por cliente como mucho
      }
    }
  }

  return resultMap;
}

/**
 * Datos de entrenos de los clientes para alimentar los avisos del coach (D-128).
 * `clientIds` son los clientes activos: sirven para ver quién dejó de entrenar hace más
 * de 12 semanas (D-fase7-9).
 */
export function useWorkoutAlerts(today: string, clientIds: readonly string[] | undefined) {
  const { tenant } = useTenancy();
  const language = useLanguage();
  const tenantId = tenant?.id ?? null;
  const insights = useFeature('insights');
  const ids = [...(clientIds ?? [])].sort();

  return useQuery({
    queryKey: [...workoutAlertsQueryKey(tenantId), today, language, ids, insights],
    queryFn: () =>
      fetchWorkoutAlertData(tenantId ?? '', today, language, ids, {
        includeTrainedBefore: insights,
      }),
    enabled: tenantId !== null && clientIds !== undefined,
  });
}
