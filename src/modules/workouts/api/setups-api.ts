import { z } from 'zod';

import type { UploadItem, UploadResult } from '@/core/native';
import { errorName, logger } from '@/core/lib';
import { getDeviceStore, userKey } from '@/core/native';
import { getSupabaseClient } from '@/core/supabase';

// Set-ups de los ejercicios por cliente (D-122).
// Uno por ejercicio y compartido entre rutinas: "Asiento 2 · Agarre línea 3".
// Se guarda en el teléfono para funcionar sin conexión (D-118).

export const setupsStoreSchema = z.record(z.string(), z.string());
export type SetupsMap = Record<string, string>;

export function setupsKey(userId: string, tenantId: string): string {
  return userKey(userId, `workouts.setups.${tenantId}`);
}

export async function readOfflineSetups(userId: string, tenantId: string): Promise<SetupsMap> {
  return (await getDeviceStore().read(setupsKey(userId, tenantId), setupsStoreSchema)) ?? {};
}

export async function writeOfflineSetups(
  userId: string,
  tenantId: string,
  setups: SetupsMap,
): Promise<void> {
  await getDeviceStore().write(setupsKey(userId, tenantId), setups);
}

export async function fetchMySetups(tenantId: string, userId: string): Promise<SetupsMap> {
  const { data, error } = await getSupabaseClient()
    .from('client_exercise_setups')
    .select('exercise_id, setup')
    .eq('tenant_id', tenantId)
    .eq('client_id', userId);

  if (error !== null) {
    throw new Error(`Could not load exercise setups: ${error.code}`);
  }

  const map: SetupsMap = {};
  for (const row of data ?? []) {
    map[row.exercise_id] = row.setup;
  }
  return map;
}

export async function saveClientSetup(
  tenantId: string,
  userId: string,
  exerciseId: string,
  setup: string,
): Promise<void> {
  const trimmed = setup.trim();
  const supabase = getSupabaseClient();
  if (trimmed === '') {
    const { error } = await supabase
      .from('client_exercise_setups')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('client_id', userId)
      .eq('exercise_id', exerciseId);
    if (error !== null) {
      throw new Error(`Could not delete setup: ${error.code}`);
    }
  } else {
    const { error } = await supabase.from('client_exercise_setups').upsert(
      {
        tenant_id: tenantId,
        client_id: userId,
        exercise_id: exerciseId,
        setup: trimmed.slice(0, 500),
      },
      { onConflict: 'tenant_id,client_id,exercise_id' },
    );
    if (error !== null) {
      throw new Error(`Could not save setup: ${error.code}`);
    }
  }
}

/** 'paused' si es cliente de alta pero el acceso está parado; ante la duda, 'unknown'. */
async function clientAccessState(
  tenantId: string,
): Promise<'active' | 'paused' | 'none' | 'unknown'> {
  try {
    const { data, error } = await getSupabaseClient().rpc('client_access_state', {
      p_tenant: tenantId,
    });
    if (error === null && (data === 'active' || data === 'paused' || data === 'none')) {
      return data;
    }
  } catch (error) {
    logger.warn('Could not read the access state', { errorName: errorName(error) });
  }
  return 'unknown';
}

const setupPayloadSchema = z.object({ exerciseId: z.string().min(1), setup: z.string() });

export async function sendSetup(item: UploadItem): Promise<UploadResult> {
  // El payload viene de la cola guardada en el teléfono: se valida. Uno mal formado
  // no se arregla reintentando y, al ir en orden, bloquearía lo que hay detrás.
  const payload = setupPayloadSchema.safeParse(item.payload);
  if (!payload.success) {
    logger.warn('Discarding a malformed setup upload', { kind: item.kind });
    return 'invalid';
  }
  const { exerciseId, setup } = payload.data;
  try {
    const supabase = getSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user === null) {
      return 'retry';
    }
    await saveClientSetup(item.tenantId, user.id, exerciseId, setup);
    return 'done';
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('permission') || message.includes('42501')) {
      // El RLS rechaza igual a quien el coach dio de baja y a quien tiene el acceso en
      // pausa: solo se descarta si de verdad ya no es cliente; si está en pausa se deja
      // pendiente, y si no se puede saber, se reintenta (D-aud3-1).
      const state = await clientAccessState(item.tenantId);
      if (state === 'none') {
        return 'no_access';
      }
      return state === 'paused' ? 'paused' : 'retry';
    }
    // Solo el código del error (sin el texto del set-up, que es del cliente).
    logger.warn('Could not upload a setup, it will be retried', { errorName: errorName(error) });
    return 'retry';
  }
}
