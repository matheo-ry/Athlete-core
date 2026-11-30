import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { DEFAULT_BRAND, useBrandPreview } from '@/core/branding';
import { useTenancy } from '@/core/tenancy';
import { buttonClassName } from '@/core/ui';

import { InviteCodeForm } from './public/InviteCodeForm';
import { SignOutButton } from './SignOutButton';

/**
 * Lo que ve un cliente (o el staff) de un negocio suspendido o cancelado
 * (D-fase5-9, PR 5.9): "[Coach] tiene la cuenta en pausa", con la marca de
 * ATHLETE CORE y las salidas de D-055: otro código, crear su negocio o cerrar
 * sesión. Además, su cuenta (descargar sus datos, dejar al coach, borrarla), que
 * no depende de que el coach pague. No se le dice por qué: eso es entre el coach
 * y la plataforma.
 */
export function TenantPausedScreen({ accountPath }: { accountPath: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tenant } = useTenancy();
  // La marca del coach no: su cuenta está en pausa.
  useBrandPreview(DEFAULT_BRAND);

  return (
    <section className="flex flex-col gap-5" data-testid="tenant-paused">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t('app.paused.title', { coach: tenant?.name ?? '' })}
        </h1>
        <p className="text-muted">{t('app.paused.description')}</p>
      </header>
      <InviteCodeForm onSubmit={(code) => void navigate(`/join?code=${code}`)} />
      <div className="border-border flex flex-col gap-2 border-t pt-4">
        <Link to="/create-business" className={buttonClassName('secondary')}>
          {t('app.welcome.createBusiness')}
        </Link>
        <Link to={accountPath} className={buttonClassName('ghost')}>
          {t('app.paused.account')}
        </Link>
        <SignOutButton />
      </div>
    </section>
  );
}
