import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { closeOnEscape, useInlineDialogFocus } from './inline-dialog';

function Screen({ isBusy = false }: { isBusy?: boolean }) {
  const [isAsking, setIsAsking] = useState(false);
  const { trigger, safe } = useInlineDialogFocus(isAsking);
  return (
    <>
      {isAsking ? null : (
        <button ref={trigger} type="button" onClick={() => setIsAsking(true)}>
          delete
        </button>
      )}
      {isAsking ? (
        <div role="alertdialog" onKeyDown={closeOnEscape(() => setIsAsking(false), isBusy)}>
          <button type="button">yes</button>
          <button ref={safe} type="button">
            no
          </button>
        </div>
      ) : null}
    </>
  );
}

describe('confirmaciones en línea', () => {
  it('el foco entra en «no»; Escape cierra y vuelve al botón que la abrió, aunque se remonte', () => {
    render(<Screen />);
    fireEvent.click(screen.getByRole('button', { name: 'delete' }));
    const no = screen.getByRole('button', { name: 'no' });
    expect(no).toHaveFocus();
    fireEvent.keyDown(no, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'delete' })).toHaveFocus();
  });

  it('ocupada, Escape no la cierra', () => {
    render(<Screen isBusy />);
    fireEvent.click(screen.getByRole('button', { name: 'delete' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'no' }), { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
