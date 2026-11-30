import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { logger } from '@/core/lib';
import {
  CONTACT_LINK_MAX,
  parseContactLinkInput,
  useContactLink,
  useSaveContactLink,
} from '@/core/tenancy';
import { Button, Card, ErrorState, Input, Spinner } from '@/core/ui';

/**
 * "Cómo contactarme", en los Ajustes del coach, solo para el dueño
 * (D-fase5-13): un enlace https (por ejemplo, WhatsApp), un teléfono (tel:) o
 * un email (mailto:). Lo ve quien termina una prueba gratuita. Se valida igual
 * que el check de la base de datos; vacío lo quita.
 */
export function ContactSection() {
  const { t } = useTranslation();
  const contact = useContactLink();

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('app.coachSettings.contact.title')}</h2>
        <p className="text-muted text-sm">{t('app.coachSettings.contact.description')}</p>
      </div>
      {contact.isPending ? <Spinner /> : null}
      {contact.isError ? <ErrorState onRetry={() => void contact.refetch()} /> : null}
      {contact.isSuccess ? <ContactForm initial={contact.data ?? ''} /> : null}
    </Card>
  );
}

function ContactForm({ initial }: { initial: string }) {
  const { t } = useTranslation();
  const save = useSaveContactLink();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const parsed = parseContactLinkInput(value);
    if (parsed.status === 'invalid') {
      setError(t('app.coachSettings.contact.invalid'));
      return;
    }
    setError(null);
    save
      .mutateAsync(parsed.value)
      .then((result) => {
        if (result === 'ok') {
          setSaved(true);
        } else if (result === 'invalid') {
          setError(t('app.coachSettings.contact.invalid'));
        } else {
          setError(t(result === 'offline' ? 'core.errors.offline' : 'core.errors.unexpected'));
        }
      })
      .catch((failure: unknown) => {
        logger.error('Could not save contact link', {
          message: failure instanceof Error ? failure.message : 'unknown',
        });
        setError(t('core.errors.unexpected'));
      });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Input
        label={t('app.coachSettings.contact.label')}
        hint={t('app.coachSettings.contact.hint')}
        error={error ?? undefined}
        name="contactLink"
        type="text"
        inputMode="url"
        autoComplete="off"
        maxLength={CONTACT_LINK_MAX}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setSaved(false);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending
            ? t('app.coachSettings.contact.saving')
            : t('app.coachSettings.contact.save')}
        </Button>
        {saved ? (
          <p role="status" className="text-muted text-sm">
            {t('app.coachSettings.contact.saved')}
          </p>
        ) : null}
      </div>
    </form>
  );
}
