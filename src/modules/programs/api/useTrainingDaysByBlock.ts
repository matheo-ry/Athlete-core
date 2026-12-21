import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { getSupabaseClient } from '@/core/supabase';
import { useTenancy } from '@/core/tenancy';

import type { ClientProgram } from '../model/assignments';

const dayRowSchema = z.object({ block_id: z.string() });

/**
 * Cuántos días de entreno (`kind = 'training'`) tiene cada bloque de las rutinas dadas.
 * La lectura de rutinas de los clientes no los trae, y el objetivo semanal los necesita
 * (D-fase7-6): sin ellos saldría siempre `null`.
 */
export async function fetchTrainingDaysByBlock(
  tenantId: string,
  programs: readonly ClientProgram[],
): Promise<Map<string, number>> {
  const programIds = [...new Set(programs.map((program) => program.id))];
  const counts = new Map<string, number>();
  if (programIds.length === 0) {
    return counts;
  }
  const { data, error } = await getSupabaseClient()
    .from('program_days')
    .select('block_id')
    .eq('tenant_id', tenantId)
    .eq('kind', 'training')
    .in('program_id', programIds);
  if (error !== null) {
    throw new Error(`Could not load training days of the programs: ${error.code}`);
  }
  for (const row of z.array(dayRowSchema).parse(data ?? [])) {
    counts.set(row.block_id, (counts.get(row.block_id) ?? 0) + 1);
  }
  return counts;
}

export function trainingDaysQueryKey(tenantId: string | null, programIds: readonly string[]) {
  return ['programs', 'training-days-by-block', tenantId, programIds] as const;
}

/** Los días de entreno por bloque de las rutinas abiertas; sin `programs`, no consulta. */
export function useTrainingDaysByBlock(programs: readonly ClientProgram[] | undefined) {
  const { tenant } = useTenancy();
  const tenantId = tenant?.id ?? null;
  const programIds = [...new Set((programs ?? []).map((program) => program.id))].sort();

  return useQuery({
    queryKey: trainingDaysQueryKey(tenantId, programIds),
    queryFn: () => fetchTrainingDaysByBlock(tenantId ?? '', programs ?? []),
    enabled: tenantId !== null && programs !== undefined,
  });
}
