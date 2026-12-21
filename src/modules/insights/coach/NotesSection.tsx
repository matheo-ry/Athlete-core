import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useLanguage } from '@/core/i18n';
import { formatDate } from '@/core/lib';

import type { SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { SummarySection } from './SummarySection';

/** Las 5 notas más recientes; cada una lleva al entreno en la pestaña "Entrenos". */
export function NotesSection({
  summary,
  workouts,
}: {
  summary: ClientSummary | null;
  workouts: SectionState;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const notes = summary?.notes ?? [];
  return (
    <SummarySection
      title={t('insights.summary.notes.title')}
      isPending={workouts.isPending}
      isError={workouts.isError}
      onRetry={workouts.retry}
    >
      {notes.length === 0 ? (
        <p className="text-muted text-sm">{t('insights.summary.notes.empty')}</p>
      ) : (
        <ul className="flex flex-col">
          {notes.map((note) => (
            <li
              key={`${note.workoutId}-${note.kind}-${note.kind === 'day' ? note.exerciseId : ''}-${note.text}`}
            >
              <Link
                to={`?tab=workouts&workout=${note.workoutId}`}
                className="focus-ring hover:bg-foreground/5 flex min-h-11 flex-col justify-center gap-0.5 rounded-xl px-2 py-2"
              >
                <span className="text-sm break-words">{note.text}</span>
                <span className="text-muted text-xs">
                  {formatDate(note.performedOn, language)}
                  {note.kind === 'day'
                    ? ` · ${note.exerciseName ?? t('insights.summary.exerciseFallback')}`
                    : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SummarySection>
  );
}
