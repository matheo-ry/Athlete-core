import { useTranslation } from 'react-i18next';

import { useProfile } from '@/core/auth';

import type { SetFormat } from '../model/workout-format';

/**
 * Cómo escribir las series para quien mira la pantalla: en su unidad de peso
 * (kg o lb, de su perfil) y con las abreviaturas de lado de su idioma.
 */
export function useSetFormat(): SetFormat {
  const { t } = useTranslation();
  const profile = useProfile();
  return {
    unit: profile.data?.weightUnit ?? 'kg',
    rightPrefix: t('workouts.set.side.rightShort'),
    leftPrefix: t('workouts.set.side.leftShort'),
  };
}
