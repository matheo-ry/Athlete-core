import type { QueryClient } from '@tanstack/react-query';

import { loadCurrentClientProgram, localToday, mondayOf, weeklyTarget } from '@/modules/programs';

// Cuántos entrenos pide esta semana la rutina vigente del cliente (D-130, D-fase7-6).

/**
 * `null` si no tiene rutina en curso o no se puede saber cuántos días de entreno tiene:
 * entonces la racha sigue pidiendo lo de siempre (ver `DEFAULT_TARGET_DAYS`).
 */
export async function fetchWeeklyTarget(
  queryClient: QueryClient,
  tenantId: string,
  clientId: string,
): Promise<number | null> {
  const today = localToday();
  const current = await loadCurrentClientProgram(queryClient, tenantId, today, clientId);
  if (current === null) {
    return null;
  }
  // Los días de entreno salen del documento de la rutina, como en `clientBlock`.
  const trainingDaysPerBlock = current.document.blocks.map(
    (block) => block.days.filter((day) => day.kind === 'training').length,
  );
  return weeklyTarget(current.program, mondayOf(today), { trainingDaysPerBlock });
}
