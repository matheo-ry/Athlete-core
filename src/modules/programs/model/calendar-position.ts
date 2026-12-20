import { addDays, daysBetween, weekdayIndex } from './calendar-dates';
import { activeMissedDayRule, doesMissedDayShift } from './calendar-rules';
import { scheduleBlocks } from './calendar-schedule';
import type {
  CalendarBlock,
  CalendarOptions,
  CalendarPosition,
  MissedDayRecord,
} from './calendar-types';

/** En qué bloque, vuelta y día va la rutina en la fecha `today`. */
export function calendarPosition(
  blocks: readonly CalendarBlock[],
  startsOn: string,
  today: string,
  startBlockId: string | null = null,
  options?: CalendarOptions,
): CalendarPosition {
  if (daysBetween(startsOn, today) < 0) {
    return { status: 'upcoming', startsOn };
  }
  const schedule = scheduleBlocks(blocks, startsOn, startBlockId, options);
  const last = schedule.at(-1);
  if (last === undefined) {
    throw new Error('A program needs at least one block');
  }
  const current =
    schedule.find((item) => item.endsOn === null || daysBetween(today, item.endsOn) >= 0) ?? last;
  const cycleDays = blocks[current.index]?.cycleDays ?? 1;

  // Con 'shift', los días saltados anteriores a today desplazan la posición efectiva.
  let shiftCountBefore = 0;
  if (options?.missedDays && options.missedDays.length > 0) {
    shiftCountBefore = options.missedDays.filter(
      (m) =>
        m.missedOn >= current.startsOn &&
        m.missedOn < today &&
        doesMissedDayShift(m.missedOn, options.rules, today),
    ).length;
  }

  const rawElapsed = daysBetween(current.startsOn, today);
  const elapsed = Math.max(0, rawElapsed - shiftCountBefore);

  let lap: number;
  let dayNumber: number;
  let isRepeating: boolean;

  if (elapsed < current.partialDays) {
    // La semana a medias: hoy es el día de la semana que toca.
    const shiftedDate = addDays(current.startsOn, elapsed);
    lap = 0;
    dayNumber = weekdayIndex(shiftedDate) + 1;
    isRepeating = false;
  } else {
    const intoLaps = elapsed - current.partialDays;
    lap = Math.floor(intoLaps / cycleDays) + 1;
    dayNumber = (intoLaps % cycleDays) + 1;
    const laps = blocks[current.index]?.laps ?? null;
    isRepeating = current === last && laps !== null && lap > laps;
  }

  // Comprobar regla 'recover' (D-125):
  // Si hoy es descanso y la regla activa hoy es 'recover', los días de descanso
  // recuperan en orden los días faltados de entreno anteriores aún pendientes.
  const activeRule = activeMissedDayRule(options?.rules, today);
  if (activeRule === 'recover' && options?.isRestDay?.(current.index, dayNumber)) {
    // Buscar días faltados de entreno antes de hoy.
    const missedList = [...(options.missedDays ?? [])]
      .filter((m) => m.missedOn < today)
      .sort((a, b) => a.missedOn.localeCompare(b.missedOn));

    if (missedList.length > 0) {
      // Simular descansos desde el primer día faltado hasta hoy
      const firstMissedDate = missedList[0]?.missedOn ?? current.startsOn;
      const queue = [...missedList];
      let assignedToToday: MissedDayRecord | null = null;

      let simDate = firstMissedDate;
      while (simDate <= today && queue.length > 0) {
        if (simDate > firstMissedDate) {
          // Evaluar si simDate era día de descanso normal
          const simElapsed = daysBetween(current.startsOn, simDate);
          const simDay =
            simElapsed < current.partialDays
              ? weekdayIndex(simDate) + 1
              : ((simElapsed - current.partialDays) % cycleDays) + 1;
          if (options.isRestDay?.(current.index, simDay)) {
            const recovered = queue.shift();
            if (simDate === today && recovered) {
              assignedToToday = recovered;
              break;
            }
          }
        }
        simDate = addDays(simDate, 1);
      }

      if (assignedToToday !== null) {
        return {
          status: 'running',
          blockIndex: current.index,
          lap,
          dayNumber: assignedToToday.dayNumber,
          isRepeating,
          isRecovery: true,
          recoveredDayNumber: assignedToToday.dayNumber,
        };
      }
    }
  }

  return {
    status: 'running',
    blockIndex: current.index,
    lap,
    dayNumber,
    isRepeating,
    isRecovery: false,
  };
}
