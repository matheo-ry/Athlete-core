import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderAppAs } from '@/test/render-app';

describe('Ajustes del coach: "Cómo contactarme" (PR 5.7, D-fase5-13)', () => {
  it('"hola" no se guarda; un enlace https sí', async () => {
    const { user } = await renderAppAs('coach@example.test', '/coach/settings');

    const field = await screen.findByRole('textbox', { name: 'Link, phone or email' });
    await user.type(field, 'hola');
    await user.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(
      await screen.findByText('Write a link that starts with https://, tel: or mailto:.'),
    ).toBeVisible();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Contact saved.')).toBeNull();

    await user.clear(field);
    await user.type(field, 'https://wa.me/34600000000');
    await user.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(await screen.findByText('Contact saved.')).toBeVisible();
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('una clienta no ve "Cómo contactarme"', async () => {
    await renderAppAs('dual@example.test', '/client/settings');

    expect(screen.queryByText('How to contact me')).toBeNull();
  });
});
