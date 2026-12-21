import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

function tabbable(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && !el.matches(':disabled') && !isHidden(el),
  );
}

/** No se ve: `display: none` en él o en quien lo contiene, o `visibility: hidden`. */
function isHidden(element: HTMLElement): boolean {
  if (element.closest('[hidden]') !== null || getComputedStyle(element).visibility === 'hidden') {
    return true;
  }
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') {
      return true;
    }
  }
  return false;
}

/**
 * El teclado en una ventana modal: el foco entra al abrirla (en `initial`, o en el primer
 * control), Tab no se sale de ella, Escape la cierra y, al cerrarse, el foco vuelve a quien
 * la abrió. Si otra ventana se abre encima, esta no hace nada con las teclas de la otra.
 */
export function useModalFocus(
  container: RefObject<HTMLElement | null>,
  onClose: () => void,
  initial?: RefObject<HTMLElement | null>,
): void {
  // `onClose` suele ser una flecha nueva en cada render: el foco no debe moverse por eso.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const target =
      initial?.current ?? (container.current ? tabbable(container.current)[0] : undefined);
    target?.focus();

    const onKey = (event: KeyboardEvent) => {
      const node = container.current;
      const active = document.activeElement;
      if (node === null) {
        return;
      }
      const dialog = node.closest('[role="dialog"]') ?? node;
      const other = active?.closest('[role="dialog"], [role="alertdialog"]');
      if (other !== null && other !== undefined && other !== dialog && !dialog.contains(other)) {
        return;
      }
      if (event.key === 'Escape') {
        close.current();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const controls = tabbable(node);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (first === undefined || last === undefined) {
        return;
      }
      const outside = !node.contains(active);
      if (event.shiftKey && (outside || active === first || active === node)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, [container, initial]);
}
