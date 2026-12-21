import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate, formatWeight } from '@/core/lib';
import type { WeightUnit } from '@/core/lib';

import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** Hasta 5 récords de las últimas 4 semanas, del más nuevo al más viejo (pesos en kg → unidad del coach). */
export function RecordsSection({
  summary,
  workouts,
  unit,
}: {
  summary: ClientSummary | null;
  workouts: SectionState;
  unit: WeightUnit;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const records = summary?.records ?? [];
  return (
    <SummarySection
      title={t('insights.summary.records.title')}
      isPending={workouts.isPending}
      isError={workouts.isError}
      onRetry={workouts.retry}
    >
      {records.length === 0 ? (
        <p className="text-muted text-sm">{t('insights.summary.records.empty')}</p>
      ) : (
        <ul className="divide-border/40 flex flex-col divide-y">
          {records.map((record) => (
            <li
              key={`${record.workoutId}-${record.exerciseId}-${record.kind}`}
              className="flex flex-col gap-0.5 py-2"
            >
              <span className="font-medium">
                {record.exerciseName ?? t('insights.summary.exerciseFallback')}
              </span>
              <span className="text-muted text-sm">
                {t(`insights.summary.records.${record.kind}`, {
                  value: formatWeight(record.valueKg, unit, language),
                })}{' '}
                · {formatDate(record.performedOn, language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SummarySection>
  );
}
