import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { Button, Pill } from '@/core/ui';

import { DELETE_ACCOUNT_SECTION, LEGAL_DOCUMENTS, paragraphKeys } from './legal-documents';
import type { LegalDocument } from './legal-documents';

interface LegalPageProps {
  document: LegalDocument;
}

/**
 * Términos, política de privacidad y condiciones para coaches (D-060). Versión 2,
 * todavía BORRADOR pendiente del abogado (D-fase4-18): ningún usuario real puede
 * registrarse hasta tener los textos definitivos, y la versión que se guarda al
 * aceptar no cambia hasta entonces.
 */
export function LegalPage({ document }: LegalPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sections = LEGAL_DOCUMENTS[document];

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Pill className="w-fit">{t('app.legal.draft')}</Pill>
        <h1 className="text-3xl leading-[1.08] font-semibold md:text-4xl">
          {t(`app.legal.${document}.title`)}
        </h1>
        <p className="text-muted text-sm">{t('app.legal.version')}</p>
        <p className="text-muted text-sm">{t('app.legal.draftNotice')}</p>
      </header>
      {sections.map((section) => {
        const prefix = `app.legal.${document}.${section.key}`;
        return (
          <section key={section.key} className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">{t(`${prefix}.title`)}</h2>
            {paragraphKeys(section).map((paragraph) => (
              <p key={paragraph}>{t(`${prefix}.${paragraph}`)}</p>
            ))}
            {document === 'privacy' && section.key === DELETE_ACCOUNT_SECTION && (
              <Link
                to="/legal/delete-account"
                className="focus-ring text-primary-readable inline-flex min-h-11 items-center rounded-md underline"
              >
                {t('app.legal.deleteAccountLink')}
              </Link>
            )}
          </section>
        );
      })}
      <Button variant="ghost" onClick={() => void navigate(-1)}>
        {t('app.legal.back')}
      </Button>
    </article>
  );
}
