import { useTranslation } from 'react-i18next';

import { cn } from '@/core/lib';

import type { ComparisonArrow } from '../model/workout-types';

const LABEL_KEYS = {
  up: 'workouts.coachTab.performanceBetter',
  down: 'workouts.coachTab.performanceWorse',
  same: 'workouts.coachTab.performanceSame',
} as const;

const SYMBOLS = { up: '↑', down: '↓', same: '→' } as const;

/** La flecha de un ejercicio frente a la vez anterior: mejor, peor o igual. */
export function CoachPerformanceArrow({ arrow }: { arrow: ComparisonArrow }) {
  const { t } = useTranslation();
  if (arrow === null) {
    return null;
  }
  const label = t(LABEL_KEYS[arrow]);
  return (
    <span
      className={cn(
        'text-sm font-bold',
        arrow === 'up' ? 'text-primary-readable' : arrow === 'down' ? 'text-danger' : 'text-muted',
      )}
      aria-label={label}
      title={label}
    >
      {SYMBOLS[arrow]}
    </span>
  );
}
