import { useMutation } from '@tanstack/react-query';

import { useAuth } from '@/core/auth';
import type { AuthFailureReason } from '@/core/auth';
import { logger, errorName } from '@/core/lib';
import { fetchBillingOverview } from '@/core/billing';
import { activeMemberships, countClientsBlockingDeletion, useTenancyContext } from '@/core/tenancy';
import type { Membership, TenancySource } from '@/core/tenancy';

import { forgetDeletedAccount } from './account-device';

export type DeleteAccountOutcome =
  | 'ok'
  | 'owner_has_active_clients'
  | 'owner_has_active_subscription'
  | Exclude<AuthFailureReason, 'unknown'>
  | 'error';

/**
 * ¿Algún negocio suyo tiene clientes activos (también en prueba, salvo con la prueba
 * terminada, D-5.4-7)? Así no se toca el logo si no se va a borrar.
 */
async function hasActiveClients(source: TenancySource, owned: readonly Membership[]) {
  const members = await Promise.all(owned.map((space) => source.listMembers(space.tenantId)));
  const now = Date.now();
  return members.some((list) => countClientsBlockingDeletion(list, now) > 0);
}

// Lo que se espera a leer la suscripción: si tarda, decide la base de datos.
const SUBSCRIPTION_CHECK_MS = 1500;

/**
 * ¿Algún negocio suyo tiene una suscripción de pago viva (sin cancelar para el fin del
 * periodo)? Así no se toca el logo si el borrado va a fallar. Si no se puede leer, no
 * decide: manda la base de datos, que lo comprueba igual (D-aud2-1).
 */
async function hasActiveSubscription(owned: readonly Membership[]) {
  for (const space of owned) {
    try {
      const overview = await Promise.race([
        fetchBillingOverview(space.tenantId),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('timeout')), SUBSCRIPTION_CHECK_MS);
        }),
      ]);
      if (
        (overview.status === 'active' || overview.status === 'past_due') &&
        !overview.cancel_at_period_end
      ) {
        return true;
      }
    } catch (error) {
      logger.info('Account: could not read the subscription before deleting', {
        errorName: errorName(error),
      });
    }
  }
  return false;
}

/** Quita el logo de cada negocio suyo antes de borrarlo (D-fase4-9). Si falla, se registra y sigue. */
async function removeLogos(source: TenancySource, owned: readonly Membership[]) {
  for (const space of owned) {
    const logoPath = space.tenant?.branding.logoPath ?? null;
    if (logoPath === null) {
      continue;
    }
    try {
      const removed = await source.removeLogo(space.tenantId);
      if (removed !== 'ok') {
        logger.error('Account: could not remove the logo before deleting', { result: removed });
        continue;
      }
      await source.deleteLogoFile(logoPath);
    } catch (error) {
      logger.error('Account: could not remove the logo before deleting', {
        errorName: errorName(error),
      });
    }
  }
}

/**
 * "Borrar mi cuenta" (D-fase4-9). Primero vuelve a entrar con la contraseña:
 * protege un móvil desbloqueado en manos de otro. Si es dueño con clientes
 * activos, para antes de tocar nada. Después quita los logos, borra la cuenta
 * en la base de datos, vacía lo guardado en el dispositivo y cierra la sesión
 * (RequireAuth lleva a /start).
 */
export function useDeleteAccount() {
  const { service, user, signOut } = useAuth();
  const { source, memberships } = useTenancyContext();

  const run = async (password: string): Promise<DeleteAccountOutcome> => {
    if (user === null) {
      return 'error';
    }
    if (!navigator.onLine) {
      return 'offline';
    }
    const signedIn = await service.signInWithPassword(user.email, password);
    if (!signedIn.ok) {
      return signedIn.reason === 'unknown' ? 'error' : signedIn.reason;
    }
    const owned = activeMemberships(memberships).filter((space) => space.role === 'owner');
    if (owned.length > 0 && (await hasActiveClients(source, owned))) {
      return 'owner_has_active_clients';
    }
    if (owned.length > 0 && (await hasActiveSubscription(owned))) {
      return 'owner_has_active_subscription';
    }
    await removeLogos(source, owned);

    const deleted = await service.deleteMyAccount();
    if (deleted !== 'ok') {
      return deleted;
    }
    // La cuenta ya no existe: pase lo que pase al limpiar, se cierra la sesión.
    try {
      await forgetDeletedAccount(user.id);
    } finally {
      await signOut({ accountDeleted: true });
    }
    return 'ok';
  };

  return useMutation<DeleteAccountOutcome, Error, string>({
    // Un fallo inesperado (por ejemplo, no se pueden leer los clientes) no
    // rompe la pantalla: se registra y se enseña el mensaje de error.
    mutationFn: (password) =>
      run(password).catch((error: unknown) => {
        logger.error('Account: delete failed', {
          errorName: errorName(error),
        });
        return 'error' as const;
      }),
  });
}
