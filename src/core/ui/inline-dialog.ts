import { useEffect, useRef } from 'react';
import type { KeyboardEvent, RefObject } from 'react';

// El teclado de las confirmaciones en línea (`alertdialog` dentro de la pantalla). No son
// ventanas: Tab sale de ellas con normalidad. Sí se cierran con Escape y devuelven el foco.

/** Para `onKeyDown` de la confirmación: Escape hace lo mismo que «Cancelar», salvo si está ocupada. */
export function closeOnEscape(onClose: () => void, isBusy = false) {
  return (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !isBusy) {
      event.stopPropagation();
      onClose();
    }
  };
}

/**
 * `trigger` va en el botón que abre la confirmación y `safe`, en el que no pierde nada (si la
 * confirmación no pone ya el foco por su cuenta). Al abrir, el foco va a `safe`; al cerrar, a
 * `trigger`, salvo que el foco ya esté en otra parte o el botón haya desaparecido.
 */
export function useInlineDialogFocus(isOpen: boolean): {
  trigger: RefObject<HTMLButtonElement | null>;
  safe: RefObject<HTMLButtonElement | null>;
} {
  const trigger = useRef<HTMLButtonElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(isOpen);

  useEffect(() => {
    if (isOpen && !wasOpen.current) {
      safe.current?.focus();
    } else if (!isOpen && wasOpen.current) {
      const active = document.activeElement;
      if (active === null || active === document.body) {
        trigger.current?.focus();
      }
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  return { trigger, safe };
}
