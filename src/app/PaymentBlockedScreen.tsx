import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { useTenancy } from '@/core/tenancy';
import { buttonClassName } from '@/core/ui';

import { InviteCodeForm } from './public/InviteCodeForm';
import { SignOutButton } from './SignOutButton';

/**
 * Lo que ve un cliente al que su coach bloquea por no tener la cuota al día (PR 6.9,
 * D-fase6-12): como la baja de D-055, sin borrar nada, y vuelve solo al pagar. La
 * marca es la del coach (el negocio sigue activo). Sin importes, botones de pago ni
 * enlaces, ni en la web ni en la app (D-fase6-3): cobrar es del 6.14. Deja las salidas
 * de siempre: otro código, su cuenta (descargar sus datos, dejar al coach, borrarla)
 * y cerrar sesión.
 */
export function PaymentBlockedScreen({ accountPath }: { accountPath: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tenant } = useTenancy();

  return (
    <section className="flex flex-col gap-5" data-testid="payment-blocked">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t('app.paymentBlocked.title', { coach: tenant?.name ?? '' })}
        </h1>
        <p className="text-muted">{t('app.paymentBlocked.description')}</p>
      </header>
      <InviteCodeForm onSubmit={(code) => void navigate(`/join?code=${code}`)} />
      <div className="border-border flex flex-col gap-2 border-t pt-4">
        <Link to={accountPath} className={buttonClassName('ghost')}>
          {t('app.paymentBlocked.account')}
        </Link>
        <SignOutButton />
      </div>
    </section>
  );
}
