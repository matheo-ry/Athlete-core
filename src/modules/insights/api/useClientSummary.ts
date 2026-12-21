import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useTenancy } from '@/core/tenancy';
import { useExerciseOptions } from '@/modules/exercises';
import { loadCurrentClientProgram, localToday } from '@/modules/programs';
import { useClientHealthData } from '@/modules/workouts';

import { buildClientSummary } from '../model/client-summary';
import { weightSummary } from '../model/summary-notes-weight';
import type { ClientSummary, SummaryWeight } from '../model/summary-types';
import type { SummaryExercise } from '../model/summary-types';
import { fetchSummaryWorkouts } from './summary-api';

export function summaryWorkoutsQueryKey(tenantId: string | null, clientId: string | null) {
  return ['insights', 'workouts', tenantId, clientId] as const;
}

export function summaryProgramQueryKey(tenantId: string | null, clientId: string | null) {
  return ['insights', 'program', tenantId, clientId] as const;
}

/** El estado de una consulta, lo justo para que cada sección pinte los suyos. */
export interface SectionState {
  isPending: boolean;
  isError: boolean;
  retry: () => void;
}

export interface ClientSummaryResult {
  /** El resumen, en cuanto hay entrenos. Cada sección mira el estado de lo suyo. */
  summary: ClientSummary | null;
  /** El peso, solo de la salud: no espera a los entrenos. `null` mientras no llega. */
  weight: SummaryWeight | null;
  workouts: SectionState;
  /** Rutina y objetivo semanal: del cumplimiento y la racha. */
  program: SectionState;
  health: SectionState;
}

/**
 * Junta lo que lee el resumen: los entrenos, la rutina vigente con sus días de entreno
 * (del documento), el peso con su consentimiento y los nombres de los ejercicios. Cada
 * pieza tiene su propia carga y su propio error: si una falla, las demás se ven (D-fase7-10).
 */
export function useClientSummary(clientId: string): ClientSummaryResult {
  const { tenant } = useTenancy();
  const tenantId = tenant?.id ?? null;
  const queryClient = useQueryClient();
  const today = useMemo(() => localToday(), []);
  const exerciseOptions = useExerciseOptions();

  const workouts = useQuery({
    queryKey: summaryWorkoutsQueryKey(tenantId, clientId),
    queryFn: () => fetchSummaryWorkouts(tenantId ?? '', clientId),
    enabled: tenantId !== null,
  });
  const program = useQuery({
    queryKey: summaryProgramQueryKey(tenantId, clientId),
    queryFn: () => loadCurrentClientProgram(queryClient, tenantId ?? '', today, clientId),
    enabled: tenantId !== null,
  });
  const health = useClientHealthData(clientId);

  const exercises = useMemo(() => {
    const map = new Map<string, SummaryExercise>();
    for (const [id, option] of exerciseOptions.byId) {
      map.set(id, { name: option.name, measurement: option.measurement });
    }
    return map;
  }, [exerciseOptions.byId]);

  const summary = useMemo(() => {
    if (workouts.data === undefined) {
      return null;
    }
    const current = program.data ?? null;
    return buildClientSummary({
      workouts: workouts.data,
      program: current?.program ?? null,
      // Los bloques de la lectura de rutinas no traen cuántos días de entreno tienen.
      trainingDaysPerBlock: current?.document.blocks.map(
        (block) => block.days.filter((day) => day.kind === 'training').length,
      ),
      exercises,
      health:
        health.data === undefined
          ? null
          : { hasConsent: health.data.hasConsent, weights: health.data.weights },
      today,
    });
  }, [workouts.data, program.data, health.data, exercises, today]);

  const weight = useMemo(
    () =>
      health.data === undefined
        ? null
        : weightSummary({ hasConsent: health.data.hasConsent, weights: health.data.weights }),
    [health.data],
  );

  return {
    summary,
    weight,
    workouts: {
      isPending: workouts.isPending || exerciseOptions.isPending,
      isError: workouts.isError || exerciseOptions.isError,
      // Los nombres de los ejercicios también alimentan esta pestaña: se vuelven a pedir.
      retry: () => void Promise.all([workouts.refetch(), exerciseOptions.refetch()]),
    },
    program: {
      isPending: program.isPending,
      isError: program.isError,
      retry: () => void program.refetch(),
    },
    health: {
      isPending: health.isPending,
      isError: health.isError,
      retry: () => void health.refetch(),
    },
  };
}
