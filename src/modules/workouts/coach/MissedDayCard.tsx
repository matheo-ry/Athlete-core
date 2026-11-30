import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate } from '@/core/lib';
import { Card } from '@/core/ui';

/** Un día faltado en la lista de entrenos del cliente (D-128). */
export function MissedDayCard({ dayName, date }: { dayName: string; date: string }) {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <Card className="border-border flex items-center justify-between border-dashed p-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold">{dayName}</span>
          <span className="bg-primary-soft text-primary-readable rounded px-2 py-0.5 text-xs font-semibold">
            {t('workouts.coachTab.missed')}
          </span>
        </div>
        <span className="text-muted text-xs">
          {formatDate(date, language)} · {t('workouts.coachTab.missedDescription')}
        </span>
      </div>
    </Card>
  );
}
