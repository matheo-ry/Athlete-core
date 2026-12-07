import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useAuth, useProfile } from '@/core/auth';
import { LanguageSwitcher } from '@/core/i18n';
import { Card, ErrorState, Spinner } from '@/core/ui';

import { ChangePasswordForm } from './ChangePasswordForm';
import { DeleteAccountSection } from './DeleteAccountSection';
import { DownloadMyDataButton } from './DownloadMyDataButton';
import { ProfileNameForm } from './ProfileNameForm';
import { SignOutButton } from './SignOutButton';
import { WeightUnitChoice } from './WeightUnitChoice';

/**
 * "Mi cuenta" (D-058): nombre, idioma, unidad de peso, el email (solo se ve),
 * cambiar la contraseña, descargar mis datos y borrar la cuenta (D-fase4-9 y
 * D-fase4-10), los textos legales y cerrar sesión. La usan el perfil del
 * cliente y los ajustes del coach.
 */
export function AccountSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = useProfile();

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <h2 className="text-lg font-semibold">{t('app.account.title')}</h2>

        {profile.isPending ? <Spinner /> : null}
        {profile.isError ? <ErrorState onRetry={() => void profile.refetch()} /> : null}
        {profile.data !== undefined ? (
          <>
            <ProfileNameForm initialName={profile.data.displayName} />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t('app.account.languageLabel')}</span>
              {/* Cambia la app al momento y se guarda en el perfil (ProfileLanguageSync). */}
              <LanguageSwitcher />
            </div>
            <WeightUnitChoice value={profile.data.weightUnit} />
          </>
        ) : null}

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('app.account.emailLabel')}</span>
          <span data-testid="account-email">{user?.email}</span>
          <span className="text-muted text-sm">{t('app.account.emailHint')}</span>
        </div>

        <ChangePasswordForm />

        <DownloadMyDataButton />

        <nav aria-label={t('app.account.legalTitle')} className="flex flex-wrap gap-x-4 text-sm">
          <Link
            to="/legal/terms"
            className="focus-ring text-primary-readable inline-flex min-h-11 items-center rounded-md underline"
          >
            {t('app.account.terms')}
          </Link>
          <Link
            to="/legal/privacy"
            className="focus-ring text-primary-readable inline-flex min-h-11 items-center rounded-md underline"
          >
            {t('app.account.privacy')}
          </Link>
        </nav>

        <SignOutButton />

        <DeleteAccountSection />
      </div>
    </Card>
  );
}
