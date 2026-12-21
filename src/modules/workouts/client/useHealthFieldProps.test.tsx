import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useHealthFieldProps } from './useHealthFieldProps';

const state = vi.hoisted(() => ({ isGranted: false, ensure: vi.fn() }));
vi.mock('@/core/tenancy', () => ({
  useHealthConsent: () => ({ isGranted: state.isGranted }),
  useHealthConsentPrompt: () => ({ ensure: state.ensure }),
}));

function Field() {
  return <textarea aria-label="note" {...useHealthFieldProps()} />;
}

describe('useHealthFieldProps (D-a11y-axe-4)', () => {
  beforeEach(() => {
    state.isGranted = false;
    state.ensure.mockReset().mockResolvedValue(false);
  });

  it('sin permiso: no se escribe, y ni el foco ni Tab lo piden', () => {
    render(<Field />);
    const field = screen.getByRole('textbox');
    expect(field).toHaveAttribute('readonly');
    fireEvent.focus(field);
    fireEvent.keyDown(field, { key: 'Tab' });
    fireEvent.keyDown(field, { key: 'Escape' });
    fireEvent.keyDown(field, { key: 'a', ctrlKey: true });
    expect(state.ensure).not.toHaveBeenCalled();
  });

  it('tocar el campo, teclear una letra, el espacio o Enter lo piden', () => {
    render(<Field />);
    const field = screen.getByRole('textbox');
    fireEvent.click(field);
    fireEvent.keyDown(field, { key: 'a' });
    fireEvent.keyDown(field, { key: ' ' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(state.ensure).toHaveBeenCalledTimes(4);
  });

  it('con permiso se escribe y no se pide nada', () => {
    state.isGranted = true;
    render(<Field />);
    const field = screen.getByRole('textbox');
    expect(field).not.toHaveAttribute('readonly');
    fireEvent.click(field);
    fireEvent.keyDown(field, { key: 'a' });
    expect(state.ensure).not.toHaveBeenCalled();
  });
});
