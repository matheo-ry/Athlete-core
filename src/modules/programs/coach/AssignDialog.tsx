import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, useModalFocus } from '@/core/ui';

interface AssignDialogProps {
  title: string;
  onClose: () => void;
  /** El formulario de asignar (`AssignForm`). */
  children: ReactNode;
}

/**
 * "Asignar" una plantilla (PR 2.13). En el móvil ocupa la pantalla; en el
 * ordenador es una ventana centrada. El teclado, con `useModalFocus`.
 */
export function AssignDialog({ title, onClose, children }: AssignDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(dialog, onClose);

  return (
    // En el móvil ocupa la pantalla entera: deja libres la barra de estado y la de gestos.
    <div className="bg-background/80 fixed inset-0 z-50 flex pt-[var(--safe-top)] pb-[var(--safe-bottom)] md:items-center md:justify-center md:p-6">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-surface flex w-full flex-col gap-4 overflow-y-auto p-5 md:surface md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-semibold break-words">
            {title}
          </h2>
          <Button variant="ghost" aria-label={t('programs.assign.close')} onClick={onClose}>
            ✕
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
