import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate, formatWeight } from '@/core/lib';
import type { WeightUnit } from '@/core/lib';

import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** Peso corporal: solo con el consentimiento de salud del cliente (D-126). */
export function WeightSection({
  summary,
  health,
  unit,
}: {
  summary: ClientSummary | null;
  health: SectionState;
  unit: WeightUnit;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const weight = summary?.weight;
  return (
    <SummarySection
      title={t('insights.summary.weight.title')}
      isPending={health.isPending}
      isError={health.isError}
      onRetry={health.retry}
    >
      {weight === undefined || !weight.hasConsent ? (
        <p className="text-muted text-sm" data-testid="summary-consent-notice">
          {t('insights.summary.weight.consentNotice')}
        </p>
      ) : weight.latest === null ? (
        <p className="text-muted text-sm">{t('insights.summary.weight.empty')}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold">
            {formatWeight(weight.latest.weightKg, unit, language)}
          </p>
          <p className="text-muted text-sm">
            {t('insights.summary.weight.measuredOn', {
              date: formatDate(weight.latest.measuredOn, language),
            })}
          </p>
          {weight.changeKg === null ? null : (
            <p className="text-sm">
              {t('insights.summary.weight.change', {
                value: `${weight.changeKg > 0 ? '+' : ''}${formatWeight(weight.changeKg, unit, language)}`,
              })}
            </p>
          )}
        </div>
      )}
    </SummarySection>
  );
}
