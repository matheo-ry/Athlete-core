import { WEEK, addDays, daysBetween, weekdayIndex } from './calendar-dates';
import { doesMissedDayShift } from './calendar-rules';
import type {
  CalendarBlock,
  CalendarOptions,
  MissedDayRecord,
  MissedDayRuleHistory,
  ScheduledBlock,
} from './calendar-types';

// Fechas de cada bloque de la rutina (D-075, D-125).

/**
 * Los bloques que se hacen, desde el de inicio, con sus fechas. Un bloque
 * semanal va de lunes a domingo: si empieza otro día, primero hace la semana
 * a medias y después sus vueltas completas (D-075). Con la regla 'shift',
 * los días faltados retrasan el final de cada bloque (D-125).
 */
export function scheduleBlocks(
  blocks: readonly CalendarBlock[],
  startsOn: string,
  startBlockId: string | null = null,
  options?: CalendarOptions,
): ScheduledBlock[] {
  const first = Math.max(
    0,
    blocks.findIndex((block) => block.id !== null && block.id === startBlockId),
  );
  const scheduled: ScheduledBlock[] = [];
  let start = startsOn;
  for (let index = first; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block === undefined) {
      break;
    }
    const weekday = weekdayIndex(start);
    const partialDays = block.cycleDays === WEEK && weekday !== 0 ? WEEK - weekday : 0;
    const isLast = index === blocks.length - 1;
    // Solo el último puede no tener fin; si otro no lo tiene, se toma 1 vuelta.
    const laps = block.laps ?? (isLast ? null : 1);
    const baseLength = laps === null ? null : partialDays + laps * block.cycleDays;

    // Con 'shift', los días saltados en este bloque retrasan su final.
    let shiftDaysInBlock = 0;
    if (baseLength !== null && options?.missedDays && options.missedDays.length > 0) {
      const unshiftedEnd = addDays(start, baseLength - 1);
      shiftDaysInBlock = options.missedDays.filter(
        (m) =>
          m.missedOn >= start &&
          m.missedOn <= unshiftedEnd &&
          doesMissedDayShift(m.missedOn, options.rules, unshiftedEnd),
      ).length;
    }

    const totalLength = baseLength === null ? null : baseLength + shiftDaysInBlock;
    scheduled.push({
      index,
      startsOn: start,
      endsOn: totalLength === null ? null : addDays(start, totalLength - 1),
      partialDays,
    });
    if (totalLength === null) {
      break;
    }
    start = addDays(start, totalLength);
  }
  return scheduled;
}

/**
 * Cuándo termina la rutina: el último día de su último bloque. Vacío si se
 * repite sin fin.
 */
export function programEndsOn(
  blocks: readonly CalendarBlock[],
  startsOn: string,
  startBlockId: string | null = null,
  options?: CalendarOptions,
): string | null {
  return scheduleBlocks(blocks, startsOn, startBlockId, options).at(-1)?.endsOn ?? null;
}

/**
 * Calcula la fecha prevista en el calendario para un día concreto (bloque, vuelta y día) (D-125).
 * Devuelve null si ese día no existe en esa vuelta (por ejemplo, lunes en una semana a medias que empezó en miércoles).
 */
export function scheduledDateForDay(
  blocks: readonly CalendarBlock[],
  startsOn: string,
  startBlockId: string | null = null,
  options: {
    blockIndex: number;
    lap: number;
    dayNumber: number;
    rules?: readonly MissedDayRuleHistory[];
    missedDays?: readonly MissedDayRecord[];
  },
): string | null {
  const schedule = scheduleBlocks(blocks, startsOn, startBlockId, {
    rules: options.rules,
    missedDays: options.missedDays,
  });
  const scheduledBlock = schedule.find((s) => s.index === options.blockIndex);
  if (scheduledBlock === undefined) {
    return null;
  }
  const cycleDays = blocks[options.blockIndex]?.cycleDays ?? 7;

  let targetLogicalOffset: number;
  if (options.lap === 0) {
    const weekday = weekdayIndex(scheduledBlock.startsOn);
    const offset = options.dayNumber - 1 - weekday;
    if (offset < 0 || offset >= scheduledBlock.partialDays) {
      return null;
    }
    targetLogicalOffset = offset;
  } else {
    targetLogicalOffset =
      scheduledBlock.partialDays + (options.lap - 1) * cycleDays + (options.dayNumber - 1);
  }

  let d = addDays(scheduledBlock.startsOn, targetLogicalOffset);
  if (options.missedDays && options.missedDays.length > 0) {
    const countShifts = (date: string) =>
      options.missedDays!.filter(
        (m) =>
          m.missedOn >= scheduledBlock.startsOn &&
          m.missedOn < date &&
          doesMissedDayShift(m.missedOn, options.rules, date),
      ).length;

    let shifts = countShifts(d);
    while (daysBetween(scheduledBlock.startsOn, d) - shifts < targetLogicalOffset) {
      d = addDays(d, 1);
      shifts = countShifts(d);
    }
  }

  return d;
}
