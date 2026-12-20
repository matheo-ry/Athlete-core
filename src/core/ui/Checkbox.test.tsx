import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('pulsar en cualquier punto de la fila marca la casilla, no solo sobre el texto', () => {
    render(<Checkbox label="Acepto" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Acepto' });
    const row = checkbox.closest('.min-h-11');
    if (row === null) {
      throw new Error('row not found');
    }

    fireEvent.click(row);

    expect(checkbox).toBeChecked();
  });

  it('enlaza el error con la casilla', () => {
    render(<Checkbox label="Acepto" error="Obligatorio" />);

    const checkbox = screen.getByRole('checkbox', { name: 'Acepto' });
    expect(checkbox).toHaveAccessibleDescription('Obligatorio');
    expect(checkbox).toBeInvalid();
  });
});
