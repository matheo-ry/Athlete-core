import { useTranslation } from 'react-i18next';

import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** La racha con el objetivo semanal de la rutina (D-130), igual que la ve el cliente. */
export function StreakSection({
  summary,
  workouts,
  program,
}: {
  summary: ClientSummary | null;
  workouts: SectionState;
  program: SectionState;
}) {
  const { t } = useTranslation();
  const streak = summary?.streak;
  return (
    <SummarySection
      title={t('insights.summary.streak.title')}
      isPending={workouts.isPending || program.isPending}
      isError={workouts.isError || program.isError}
      onRetry={() => {
        if (workouts.isError) workouts.retry();
        if (program.isError) program.retry();
      }}
    >
      {streak === undefined ? null : (
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">
            {streak.current === 0
              ? t('insights.summary.streak.none')
              : t('insights.summary.streak.current', { count: streak.current })}
          </p>
          <p className="text-muted text-sm">
            {t('insights.summary.streak.detail', {
              max: streak.max,
              target: streak.targetDays,
              count: streak.targetDays,
            })}
          </p>
        </div>
      )}
    </SummarySection>
  );
}
