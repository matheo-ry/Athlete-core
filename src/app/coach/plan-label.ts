import type { TFunction } from 'i18next';

const KNOWN_PLANS = new Set(['free', 'starter', 'pro', 'studio']);

/** El nombre del plan en el idioma de la app; uno desconocido sale con su clave. */
export function planLabel(t: TFunction, plan: string): string {
  return KNOWN_PLANS.has(plan) ? t(`app.billing.plans.${plan}`) : plan;
}
