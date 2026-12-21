import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Input, closeOnEscape } from '@/core/ui';

import { isPurgeConfirmed } from '../model/purge-confirm';

interface PurgeClientDialogProps {
  clientName: string;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Lo que se borra, en el orden de D-fase4-8. */
const DELETED_ITEMS = [
  'workouts',
  'programs',
  'missedDays',
  'bodyData',
  'healthConsent',
  'setups',
  'membership',
] as const;

/**
 * "Borrar datos para siempre" (D-fase4-8): lista lo que se borra y pide
 * escribir BORRAR (DELETE en inglés). Hasta entonces el botón está desactivado:
 * así no se borra nada por un toque.
 */
export function PurgeClientDialog({
  clientName,
  isPending,
  onCancel,
  onConfirm,
}: PurgeClientDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [typed, setTyped] = useState('');
  const word = t('clients.purge.confirmWord');
  const isConfirmed = isPurgeConfirmed(typed, word);
  const dialog = useRef<HTMLDivElement>(null);

  // El foco va al campo: lo primero que hay que hacer es escribir la palabra.
  useEffect(() => {
    dialog.current?.querySelector('input')?.focus();
  }, []);

  return (
    <div
      ref={dialog}
      role="alertdialog"
      aria-labelledby={titleId}
      onKeyDown={closeOnEscape(onCancel, isPending)}
      className="border-danger/40 bg-danger-soft flex flex-col gap-3 rounded-2xl border p-4"
    >
      <p id={titleId} className="font-semibold">
        {t('clients.purge.title', { name: clientName })}
      </p>
      <p className="text-sm">{t('clients.purge.listIntro')}</p>
      <ul className="list-disc pl-5 text-sm">
        {DELETED_ITEMS.map((item) => (
          <li key={item}>{t(`clients.purge.items.${item}`)}</li>
        ))}
      </ul>
      <p className="text-sm">{t('clients.purge.accountKept')}</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (isConfirmed && !isPending) {
            onConfirm();
          }
        }}
      >
        <Input
          label={t('clients.purge.typeLabel', { word })}
          name="purge-confirm"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="danger" disabled={!isConfirmed || isPending}>
            {isPending ? t('clients.purge.deleting') : t('clients.purge.confirm')}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {t('clients.detail.cancel')}
          </Button>
        </div>
      </form>
    </div>
  );
}
