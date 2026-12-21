import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';

import { formatNumber } from './format-number';
import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** Cumplimiento de las 4 últimas semanas completas y la semana en curso (D-fase7-7). */
export function ComplianceSection({
  summary,
  workouts,
  program,
}: {
  summary: ClientSummary | null;
  workouts: SectionState;
  program: SectionState;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { compliance, currentWeek } = summary ?? {};
  return (
    <SummarySection
      title={t('insights.summary.compliance.title')}
      isPending={workouts.isPending || program.isPending}
      isError={workouts.isError || program.isError}
      onRetry={() => {
        if (workouts.isError) workouts.retry();
        if (program.isError) program.retry();
      }}
    >
      {compliance === null || compliance === undefined ? (
        <p className="text-muted text-sm">{t('insights.summary.compliance.empty')}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold">
            {t('insights.summary.compliance.percent', {
              value: formatNumber(compliance.percent, language),
            })}
          </p>
          <p className="text-muted text-sm">
            {t('insights.summary.compliance.detail', {
              done: compliance.done,
              target: compliance.target,
              count: compliance.weeks.length,
            })}
          </p>
        </div>
      )}
      {currentWeek?.target === null || currentWeek === undefined ? null : (
        <p className="text-muted mt-2 text-sm">
          {t('insights.summary.compliance.thisWeek', {
            done: currentWeek.done,
            target: currentWeek.target,
          })}
        </p>
      )}
    </SummarySection>
  );
}
