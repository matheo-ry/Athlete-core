import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { failureMessageKey, useAuth } from '@/core/auth';
import { shareOrDownloadFile } from '@/core/native';
import { Button } from '@/core/ui';

import { exportBlob, exportFileName } from './account-export';

/**
 * "Descargar mis datos" (D-fase4-10): un JSON con todo lo suyo y nada de otros.
 * En la web se descarga; en la app se abre el menú de compartir del móvil.
 */
export function DownloadMyDataButton() {
  const { t } = useTranslation();
  const { service } = useAuth();
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const download = useMutation({
    mutationFn: async () => {
      if (!navigator.onLine) {
        return { text: t('core.errors.offline'), isError: true };
      }
      const result = await service.exportMyData();
      if (!result.ok) {
        return { text: t(failureMessageKey(result.reason)), isError: true };
      }
      const name = exportFileName(t('app.account.export.fileName'), new Date());
      const outcome = await shareOrDownloadFile(exportBlob(result.data), name);
      if (outcome === 'failed') {
        return { text: t('core.errors.unexpected'), isError: true };
      }
      return outcome === 'cancelled'
        ? null
        : { text: t('app.account.export.done'), isError: false };
    },
    onSuccess: setMessage,
  });

  return (
    <div className="flex flex-col items-start gap-2">
      <h3 className="font-semibold">{t('app.account.export.title')}</h3>
      <p className="text-muted text-sm">{t('app.account.export.description')}</p>
      <Button
        variant="secondary"
        onClick={() => {
          setMessage(null);
          download.mutate();
        }}
        disabled={download.isPending}
      >
        {download.isPending ? t('app.account.export.preparing') : t('app.account.export.button')}
      </Button>
      {message !== null ? (
        <p
          role={message.isError ? 'alert' : 'status'}
          className={message.isError ? 'text-danger text-sm font-medium' : 'text-sm'}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
