import type { KeyboardEvent } from 'react';

import { useHealthConsent, useHealthConsentPrompt } from '@/core/tenancy';

/**
 * Un campo de texto con datos de salud (D-126): sin permiso no se puede escribir, y la
 * ventana se pide al usarlo (tocarlo o teclear), no al recibir el foco. Si saltara con el
 * foco, quien va con teclado no podría pasar de largo (D-a11y-axe-4).
 */
export function useHealthFieldProps() {
  const { ensure } = useHealthConsentPrompt();
  const { isGranted } = useHealthConsent();

  const ask = () => {
    if (!isGranted) {
      void ensure();
    }
  };

  return {
    readOnly: !isGranted,
    onClick: ask,
    onKeyDown: (event: KeyboardEvent) => {
      // Una letra, el espacio o Enter: intenta escribir. Tab, Escape y demás pasan de largo.
      const isWriting = event.key.length === 1 || event.key === 'Enter';
      if (isWriting && !event.ctrlKey && !event.metaKey && !event.altKey) {
        ask();
      }
    },
  };
}
