import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useFeature } from '@/core/flags';
import { isNativeApp } from '@/core/native';
import { useTenancy } from '@/core/tenancy';
import { Card, Icon } from '@/core/ui';

import { AccountSection } from '../AccountSection';
import { MySpacesSection } from '../MySpacesSection';
import { BrandSection } from './BrandSection';
import { ContactSection } from './ContactSection';
import { SharingSection } from './SharingSection';
import { TrainingSection } from './TrainingSection';

/**
 * Ajustes del coach: "Marca" (solo el dueño, PR 1.15 y 1.16, con el logo),
 * "Entrenamiento" (solo el dueño, PR 2.10b: RIR o RPE), "Cómo contactarme"
 * (solo el dueño, PR 5.7),
 * "Mis espacios" (PR 1.14) y "Mi cuenta" (PR 1.13).
 */
export function CoachSettingsPage() {
  const { t } = useTranslation();
  const { tenant, role } = useTenancy();
  // Cuotas de clientes (PR 6.9): solo el dueño, solo en la web y con el flag encendido.
  const clientPaymentsOn = useFeature('client_payments');
  const showClientFees = role === 'owner' && clientPaymentsOn && !isNativeApp();

  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <header>
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t('app.coachSettings.title')}
        </h1>
      </header>
      {/* `key`: al cambiar de negocio, el formulario empieza con su marca. */}
      {role === 'owner' ? (
        // "Plan y facturación" (PR 5.9): pantalla propia, también para llegar desde los avisos.
        <Card className="p-2 md:p-2">
          <Link
            to="/coach/billing"
            className="focus-ring hover:bg-foreground/5 flex min-h-14 items-center gap-3 rounded-xl px-3"
          >
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{t('app.billing.title')}</span>
              <span className="text-muted text-sm">{t('app.billing.description')}</span>
            </span>
            <Icon name="chevronRight" className="text-muted size-5" />
          </Link>
        </Card>
      ) : null}
      {showClientFees ? (
        <Card className="p-2 md:p-2">
          <Link
            to="/coach/client-fees"
            className="focus-ring hover:bg-foreground/5 flex min-h-14 items-center gap-3 rounded-xl px-3"
          >
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{t('app.clientFees.title')}</span>
              <span className="text-muted text-sm">{t('app.clientFees.description')}</span>
            </span>
            <Icon name="chevronRight" className="text-muted size-5" />
          </Link>
        </Card>
      ) : null}
      {tenant !== null && role === 'owner' ? (
        <BrandSection key={`brand-${tenant.id}`} tenant={tenant} />
      ) : null}
      {tenant !== null && role === 'owner' ? (
        <TrainingSection key={`training-${tenant.id}`} />
      ) : null}
      {tenant !== null && role === 'owner' ? <ContactSection key={`contact-${tenant.id}`} /> : null}
      {tenant !== null && role === 'owner' ? <SharingSection key={`sharing-${tenant.id}`} /> : null}
      <MySpacesSection />
      <AccountSection />
    </section>
  );
}
