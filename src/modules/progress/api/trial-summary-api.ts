import { getSupabaseClient } from '@/core/supabase';
import { z } from 'zod';

import { parseTrialSummary } from '../model/trial-summary-schema';
import type { TrialSummaryData } from '../model/trial-summary-schema';

/**
 * El resumen de la prueba de quien llama en ese negocio (get_trial_summary,
 * PR 5.4). Es lo único que puede pedir con la prueba caducada: la base de datos
 * ya no le deja leer nada más del negocio (D-fase5-12).
 */
export async function fetchTrialSummary(tenantId: string): Promise<TrialSummaryData> {
  const { data, error } = await getSupabaseClient().rpc('get_trial_summary', {
    p_tenant_id: tenantId,
  });
  if (error !== null) {
    throw new Error(`Could not load trial summary: ${error.code}`);
  }
  return parseTrialSummary(data);
}

const libraryRowSchema = z.object({ key: z.string(), name_en: z.string(), name_es: z.string() });

export type LibraryNames = ReadonlyMap<string, { en: string; es: string }>;

/**
 * Los nombres de los ejercicios de la biblioteca (catálogo de la plataforma,
 * lo lee cualquiera con sesión). El resumen solo trae su clave.
 */
export async function fetchLibraryNames(keys: readonly string[]): Promise<LibraryNames> {
  if (keys.length === 0) {
    return new Map();
  }
  const { data, error } = await getSupabaseClient()
    .from('exercise_library')
    .select('key, name_en, name_es')
    .in('key', [...keys]);
  if (error !== null) {
    throw new Error(`Could not load exercise names: ${error.code}`);
  }
  return new Map(
    z
      .array(libraryRowSchema)
      .parse(data)
      .map((row) => [row.key, { en: row.name_en, es: row.name_es }]),
  );
}
