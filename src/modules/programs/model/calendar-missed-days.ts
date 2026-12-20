import { addDays, daysBetween } from './calendar-dates';
import { calendarPosition } from './calendar-position';
import type { CalendarBlock, MissedDayRecord, MissedDayRuleHistory } from './calendar-types';

export interface MissedDayToSync {
  program_day_id: string;
  missed_on: string;
  day_number: number;
  block_id: string | null;
}

/**
 * Función pura que calcula los días de entreno faltados que deben registrarse en la BD (D-125).
 * Cada día saltado se añade al acumulado de simulación para que los siguientes días proyecten
 * con exactitud los desplazamientos ('shift') o recuperaciones ('recover').
 */
export function calculateMissedDaysToSync(
  program: {
    startsOn: string;
    mode: 'calendar' | 'list';
    startBlockId: string | null;
    blocks: readonly CalendarBlock[];
    missedDayRules?: readonly MissedDayRuleHistory[];
    missedDays?: readonly MissedDayRecord[];
    workouts?: readonly {
      performedOn?: string;
      closedAt?: string | null;
    }[];
  },
  document: {
    blocks: readonly {
      id?: string | null;
      days: readonly {
        id?: string | null;
        dayNumber: number;
        kind: 'training' | 'rest';
      }[];
    }[];
  },
  today: string,
): MissedDayToSync[] {
  if (program.mode !== 'calendar' || daysBetween(program.startsOn, today) <= 0) {
    return [];
  }

  const currentMissedDays: MissedDayRecord[] = [...(program.missedDays ?? [])];
  const recordedMissedDates = new Set(currentMissedDays.map((m) => m.missedOn));
  const performedDates = new Set(
    program.workouts
      ?.filter((w) => w.closedAt !== null && w.performedOn !== undefined)
      .map((w) => w.performedOn!) ?? [],
  );
  const toSync: MissedDayToSync[] = [];

  let cur = program.startsOn;
  const minDate = addDays(today, -60);
  if (cur < minDate) {
    cur = minDate;
  }
  const yesterday = addDays(today, -1);

  const isRestDay = (blockIndex: number, dayNumber: number) => {
    const docBlock = document.blocks[blockIndex];
    const day = docBlock?.days.find((d) => d.dayNumber === dayNumber);
    return day?.kind === 'rest';
  };

  while (cur <= yesterday) {
    if (!recordedMissedDates.has(cur) && !performedDates.has(cur)) {
      const pos = calendarPosition(program.blocks, program.startsOn, cur, program.startBlockId, {
        rules: program.missedDayRules,
        missedDays: currentMissedDays,
        isRestDay,
      });

      if (pos.status === 'running') {
        const docBlock = document.blocks[pos.blockIndex];
        const day = docBlock?.days.find((d) => d.dayNumber === pos.dayNumber);
        if (day?.kind === 'training' && day.id) {
          const item: MissedDayToSync = {
            program_day_id: day.id,
            missed_on: cur,
            day_number: day.dayNumber,
            block_id: docBlock?.id ?? null,
          };
          toSync.push(item);
          currentMissedDays.push({
            programDayId: day.id,
            dayNumber: day.dayNumber,
            blockId: docBlock?.id ?? null,
            missedOn: cur,
          });
          recordedMissedDates.add(cur);
        }
      }
    }
    cur = addDays(cur, 1);
  }

  return toSync;
}
