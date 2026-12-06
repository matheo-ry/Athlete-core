import { Outlet, useLocation } from 'react-router';

import { cn } from '@/core/lib';
import {
  HealthConsentPromptProvider,
  isTenantInactive,
  useActiveClientPayment,
  useActiveTenantStatus,
  useActiveTrial,
} from '@/core/tenancy';
import { TrialClosingScreen } from '@/modules';

import { BottomNav } from '../BottomNav';
import { BrandMark } from '../BrandMark';
import { PaymentBlockedScreen } from '../PaymentBlockedScreen';
import { PlatformBrand } from '../PlatformBrand';
import { TenantPausedScreen } from '../TenantPausedScreen';
import { useShellNav, useTrialEndedNav } from '../useShellNav';
import { HealthConsentDialog } from './HealthConsentDialog';

/**
 * Carcasa del perfil CLIENTE: pensada para móvil y para usarse en mitad de un
 * entreno. Barra inferior flotante siempre, contenido en una columna
 * (ARQUITECTURA §7).
 *
 * Con la prueba gratuita terminada (PR 5.8), la base de datos ya no le deja
 * leer nada del negocio: en vez de cualquier pantalla sale la de cierre, y la
 * barra se ve en gris salvo el inicio y el perfil (cuenta, datos y salir).
 */
export function ClientLayout() {
  const items = useShellNav('client');
  const trialEndedItems = useTrialEndedNav();
  const trial = useActiveTrial();
  const { pathname } = useLocation();
  // Negocio suspendido o cancelado (D-fase5-9): "[Coach] tiene la cuenta en pausa",
  // sin barra ni nada del negocio. El pago pendiente no se le dice (D-fase5-8).
  const paused = isTenantInactive(useActiveTenantStatus());
  const trialEnded = trial.kind === 'ended';
  // Su coach bloquea a quien no paga y no ha pagado (PR 6.9): la base de datos no le deja leer nada.
  const paymentBlocked = useActiveClientPayment().blocked && !paused && !trialEnded;
  const showClosing = trialEnded && !pathname.startsWith('/client/profile');
  // Entrenando, la pantalla es solo para las series y el descanso: sin barra.
  const isTraining = !trialEnded && pathname.startsWith('/client/workout');

  if (paused) {
    return (
      <HealthConsentPromptProvider>
        {/* También en su perfil: nada lleva la marca del coach en pausa. */}
        <PlatformBrand />
        <div className="flex flex-1 flex-col">
          <header className="flex items-center gap-2 px-5 pt-4">
            <BrandMark />
          </header>
          <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-5 pb-[calc(2rem+var(--safe-bottom))]">
            {pathname.startsWith('/client/profile') ? (
              <Outlet />
            ) : (
              <TenantPausedScreen accountPath="/client/profile" />
            )}
          </main>
        </div>
      </HealthConsentPromptProvider>
    );
  }

  if (paymentBlocked) {
    return (
      <HealthConsentPromptProvider>
        <div className="flex flex-1 flex-col">
          <header className="flex items-center gap-2 px-5 pt-4">
            <BrandMark />
          </header>
          <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-5 pb-[calc(2rem+var(--safe-bottom))]">
            {pathname.startsWith('/client/profile') ? (
              <Outlet />
            ) : (
              <PaymentBlockedScreen accountPath="/client/profile" />
            )}
          </main>
        </div>
      </HealthConsentPromptProvider>
    );
  }

  return (
    <HealthConsentPromptProvider>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center gap-2 px-5 pt-4">
          <BrandMark />
        </header>
        {/* Deja sitio a la barra inferior flotante y a la de gestos del móvil. */}
        <main
          className={cn(
            'mx-auto w-full max-w-xl flex-1 px-5 pt-5',
            isTraining
              ? 'pb-[calc(2rem+var(--safe-bottom))]'
              : 'pb-[calc(6.5rem+var(--safe-bottom))]',
          )}
        >
          {/* Cada pantalla entra con un pequeño ascenso; al cambiar de ruta, de nuevo. */}
          <div key={pathname} className="animate-rise">
            {showClosing ? <TrialClosingScreen /> : <Outlet />}
          </div>
        </main>
        {isTraining ? null : <BottomNav items={trialEnded ? trialEndedItems : items} />}
        {trialEnded ? null : <HealthConsentDialog />}
      </div>
    </HealthConsentPromptProvider>
  );
}
