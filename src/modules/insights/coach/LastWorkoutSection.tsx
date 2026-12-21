import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate } from '@/core/lib';

import { formatNumber } from './format-number';
import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** El último entreno y cada cuántos días entrena, ahora y antes (D-fase7-10). */
export function LastWorkoutSection({
  summary,
  workouts,
}: {
  summary: ClientSummary | null;
  workouts: SectionState;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const last = summary?.lastWorkout ?? null;
  const frequency = summary?.frequency;
  return (
    <SummarySection
      title={t('insights.summary.last.title')}
      isPending={workouts.isPending}
      isError={workouts.isError}
      onRetry={workouts.retry}
    >
      {last === null ? (
        <p className="text-muted text-sm">{t('insights.summary.last.empty')}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">
            {last.daysAgo === 0
              ? t('insights.summary.last.today')
              : t('insights.summary.last.daysAgo', { count: last.daysAgo })}
          </p>
          <p className="text-muted text-sm">{formatDate(last.performedOn, language)}</p>
          {frequency?.recentAverageGap === null || frequency === undefined ? null : (
            <p className="text-sm">
              {t('insights.summary.last.frequency', {
                days: formatNumber(frequency.recentAverageGap, language),
                // El plural según lo que se lee ("1" es singular aunque la media sea 1,02).
                count: Math.round(frequency.recentAverageGap * 10) / 10,
              })}
              {frequency.previousAverageGap === null
                ? ''
                : ` ${t('insights.summary.last.before', { days: formatNumber(frequency.previousAverageGap, language) })}`}
            </p>
          )}
        </div>
      )}
    </SummarySection>
  );
}
