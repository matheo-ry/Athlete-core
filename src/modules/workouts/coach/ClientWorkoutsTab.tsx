import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import type { ClientProfileTabProps } from '@/core/modules';
import { EmptyState, ErrorState, Spinner } from '@/core/ui';

import { useClientWorkouts } from '../api/useClientWorkouts';
import type { HistoryItem } from '../model/workout-types';
import { useSetFormat } from '../shared/useSetFormat';
import { ClientHealthSummary } from './ClientHealthSummary';
import { CoachWorkoutCard } from './CoachWorkoutCard';
import { MissedDayCard } from './MissedDayCard';

/**
 * Pestaña "Entrenos" en la ficha del cliente para el coach (PR 3.13, D-124, D-126, D-127, D-128).
 * Arriba, sus datos de salud (con su propia carga y su propio error); debajo,
 * los entrenos y los días faltados, del más nuevo al más viejo.
 */
export function ClientWorkoutsTab({ clientId }: ClientProfileTabProps) {
  const { t } = useTranslation();
  const workoutsQuery = useClientWorkouts(clientId);
  const setFormat = useSetFormat();
  // El Resumen enlaza a un entreno con `?workout=<id>`. Un id que no es de este cliente no
  // coincide con ninguna tarjeta y no pasa nada.
  const focusedWorkoutId = useSearchParams()[0].get('workout');

  const historyItems: HistoryItem[] = useMemo(() => {
    const workoutsList: HistoryItem[] = workoutsQuery.workouts.map((w) => ({
      type: 'workout',
      id: w.id,
      date: w.performed_on,
      dayNumber: w.day_number,
      programDayId: w.program_day_id,
      workout: w,
    }));
    const missedList: HistoryItem[] = workoutsQuery.missedDays.map((m) => ({
      type: 'missed_day',
      id: m.id,
      date: m.missed_on,
      dayNumber: m.day_number,
      programDayId: m.program_day_id,
      missedDay: m,
    }));
    return [...workoutsList, ...missedList].sort((a, b) => b.date.localeCompare(a.date));
  }, [workoutsQuery.workouts, workoutsQuery.missedDays]);

  const dayName = (item: HistoryItem) =>
    workoutsQuery.daysMap.get(item.programDayId ?? '') ??
    t('workouts.coachTab.day', { number: item.dayNumber });

  return (
    <div className="flex flex-col gap-6">
      <ClientHealthSummary clientId={clientId} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t('workouts.coachTab.title')}</h2>
        {workoutsQuery.isPending ? (
          <Spinner />
        ) : workoutsQuery.isError ? (
          <ErrorState onRetry={() => void workoutsQuery.refetch()} />
        ) : historyItems.length === 0 ? (
          <EmptyState title={t('workouts.coachTab.empty')} />
        ) : (
          <div className="flex flex-col gap-3">
            {historyItems.map((item) =>
              item.type === 'missed_day' ? (
                <MissedDayCard key={`missed-${item.id}`} dayName={dayName(item)} date={item.date} />
              ) : (
                <CoachWorkoutCard
                  key={`workout-${item.id}`}
                  workout={item.workout}
                  dayName={dayName(item)}
                  allWorkouts={workoutsQuery.workouts}
                  setups={workoutsQuery.setupsMap}
                  setFormat={setFormat}
                  isFocused={item.id === focusedWorkoutId}
                />
              ),
            )}
          </div>
        )}
      </section>
    </div>
  );
}
