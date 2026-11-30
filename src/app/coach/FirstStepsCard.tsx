import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useTenancy, useTenantMembers } from '@/core/tenancy';
import type { TenantMember } from '@/core/tenancy';
import { Card } from '@/core/ui';

const STEPS = [
  { to: '/coach/clients', title: 'shareCode', hint: 'shareCodeHint' },
  { to: '/coach/settings', title: 'brand', hint: 'brandHint' },
] as const;

/** ¿Ya tiene algún cliente activo, también en prueba? (D-5.7-6) */
function hasAnyActiveClient(members: readonly TenantMember[]): boolean {
  return members.some((member) => member.role === 'client' && member.status === 'active');
}

/**
 * "Primeros pasos" en el inicio del coach (D-049): compartir el código y
 * personalizar la marca. Desaparece con su primer cliente activo, también si
 * está en prueba: ya ha compartido un código (D-5.7-6).
 */
export function FirstStepsCard() {
  const { t } = useTranslation();
  const { role } = useTenancy();
  const members = useTenantMembers();

  if (role !== 'owner' || members.data === undefined || hasAnyActiveClient(members.data)) {
    return null;
  }

  return (
    <Card>
      <h2 className="mb-2 font-semibold">{t('app.coachHome.firstSteps.title')}</h2>
      <ul className="flex flex-col">
        {STEPS.map((step) => (
          <li key={step.to}>
            <Link
              to={step.to}
              className="focus-ring hover:bg-foreground/5 flex min-h-14 items-center gap-3 rounded-xl px-2"
            >
              <span className="flex flex-1 flex-col">
                <span className="font-medium">{t(`app.coachHome.firstSteps.${step.title}`)}</span>
                <span className="text-muted text-sm">
                  {t(`app.coachHome.firstSteps.${step.hint}`)}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="text-muted size-5" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
