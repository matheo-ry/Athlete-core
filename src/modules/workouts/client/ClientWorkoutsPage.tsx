import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { canLogWorkouts } from '@/core/native';
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from '@/core/ui';

import { useClientHistory, useCorrectWorkout } from '../api/useClientHistory';
import {
  canCorrectWorkout,
  isPreviousRoutine,
  type ClientWorkoutRecord,
} from '../model/workout-correction';
import { WorkoutCorrectionDialog } from './WorkoutCorrectionDialog';
import { WorkoutHistoryCard } from './WorkoutHistoryCard';

/**
 * Vista "Mis entrenos" del cliente (/client/history, D-116, D-124, D-129).
 * - En la app y en la web (en la web, solo lectura).
 * - Orden del más nuevo al más viejo.
 * - Series con formato "45×8(1) / 45×7(1)".
 * - Marcas "Editado" y "Pendiente de subir".
 * - "Corregir" en la app durante 7 días desde el cierre.
 * - Entrenos de rutinas anteriores con el nombre de su rutina.
 */
export function ClientWorkoutsPage() {
  const { t } = useTranslation();
  const isMobile = canLogWorkouts();

  const history = useClientHistory();
  const correctMutation = useCorrectWorkout();

  const [expandedWorkouts, setExpandedWorkouts] = useState<Set<string>>(() => new Set());
  const [correctingWorkout, setCorrectingWorkout] = useState<ClientWorkoutRecord | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedWorkouts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  if (history.isPending) {
    return <Spinner />;
  }

  if (history.isError) {
    return <ErrorState onRetry={() => void history.refetch()} />;
  }

  const workouts = history.workouts;

  return (
    <section className="flex flex-col gap-5">
      <PageHeader title={t('workouts.history.title')} />

      {workouts.length === 0 ? (
        <Card>
          <EmptyState title={t('workouts.history.empty')} />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {workouts.map((workout) => (
            <WorkoutHistoryCard
              key={workout.id}
              workout={workout}
              isPrevious={isPreviousRoutine(workout.program_id, history.currentProgramId)}
              isPendingUpload={history.pendingUploadIds.has(workout.id)}
              allowCorrection={canCorrectWorkout(workout, isMobile)}
              isExpanded={expandedWorkouts.has(workout.id)}
              onToggle={() => toggleExpand(workout.id)}
              onCorrect={() => setCorrectingWorkout(workout)}
            />
          ))}
        </div>
      )}

      {correctingWorkout !== null ? (
        <WorkoutCorrectionDialog
          workout={correctingWorkout}
          isOpen={true}
          onClose={() => setCorrectingWorkout(null)}
          onSave={async (updated) => {
            await correctMutation.mutateAsync(updated);
          }}
        />
      ) : null}
    </section>
  );
}
