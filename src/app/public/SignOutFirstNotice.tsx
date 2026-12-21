import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/core/auth';

import { SignOutButton } from '../SignOutButton';

/**
 * Quien ya tiene la sesión abierta al llegar a /verify o /reset-password: confirmar un
 * código con otro email cambiaría la sesión de uno a otro sin cerrar la primera. Se pide
 * cerrar sesión antes de seguir. Devuelve `true` mientras siga con la sesión con la que
 * llegó; si entra otra después (al confirmar el código), no vuelve a bloquear.
 */
export function useMustSignOutFirst(): boolean {
  const { status, user } = useAuth();
  // Con quién estaba la sesión al terminar de cargar (al principio se está leyendo).
  const [arrivedAs, setArrivedAs] = useState<{ id: string | null } | null>(null);
  if (arrivedAs === null && status !== 'loading') {
    setArrivedAs({ id: user?.id ?? null });
  }
  return arrivedAs?.id != null && user?.id === arrivedAs.id;
}

export function SignOutFirstNotice() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t('app.signOutFirst.title')}
        </h1>
        <p className="text-muted">
          {t('app.signOutFirst.description', { email: user?.email ?? '' })}
        </p>
      </header>
      <SignOutButton />
    </>
  );
}
