import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { env } from '@/core/config';

interface DeleteAccountPageProps {
  /** El email de contacto. Por defecto, `VITE_SUPPORT_EMAIL`; sin él no sale esa línea. */
  supportEmail?: string | null;
}

const STEPS = ['step1', 'step2', 'step3'] as const;
const DELETED = ['deleted1', 'deleted2', 'deleted3', 'deleted4'] as const;
const KEPT = ['kept1', 'kept2'] as const;

const linkClass =
  'focus-ring text-primary-readable inline-flex min-h-11 items-center rounded-md underline';

/**
 * Página pública "Borrar tu cuenta" (D-fase4-18). Google Play exige un enlace web
 * que explique cómo pedir el borrado, así que se abre sin sesión. El borrado de
 * verdad se hace dentro de la app (D-fase4-9).
 */
export function DeleteAccountPage({ supportEmail = env.supportEmail }: DeleteAccountPageProps) {
  const { t } = useTranslation();

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t('app.legal.deleteAccount.title')}
        </h1>
        <p>{t('app.legal.deleteAccount.intro')}</p>
      </header>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">{t('app.legal.deleteAccount.stepsTitle')}</h2>
        <ol className="flex list-decimal flex-col gap-1 pl-6">
          {STEPS.map((step) => (
            <li key={step}>{t(`app.legal.deleteAccount.${step}`)}</li>
          ))}
        </ol>
        <p className="text-muted text-sm">{t('app.legal.deleteAccount.coachNote')}</p>
        <p className="text-muted text-sm">{t('app.legal.deleteAccount.downloadNote')}</p>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">{t('app.legal.deleteAccount.deletedTitle')}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6">
          {DELETED.map((item) => (
            <li key={item}>{t(`app.legal.deleteAccount.${item}`)}</li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">{t('app.legal.deleteAccount.keptTitle')}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6">
          {KEPT.map((item) => (
            <li key={item}>{t(`app.legal.deleteAccount.${item}`)}</li>
          ))}
        </ul>
      </section>
      {supportEmail && <p>{t('app.legal.deleteAccount.contact', { email: supportEmail })}</p>}
      <Link to="/legal/privacy" className={linkClass}>
        {t('app.legal.deleteAccount.privacyLink')}
      </Link>
    </article>
  );
}
