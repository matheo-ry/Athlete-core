import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp, renderAppAs } from '@/test/render-app';

describe('Ajustes del coach: "Entrenamiento" (PR 2.10b, D-076)', () => {
  it('el dueño elige RIR o RPE; por defecto, RIR', async () => {
    const { user } = await renderAppAs('coach@example.test', '/coach/settings');

    const rir = await screen.findByRole('button', { name: 'RIR (reps in reserve)' });
    const rpe = screen.getByRole('button', { name: 'RPE (effort from 1 to 10)' });
    expect(rir).toHaveAttribute('aria-pressed', 'true');

    await user.click(rpe);
    expect(
      await screen.findByRole('button', { name: 'RPE (effort from 1 to 10)', pressed: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'RIR (reps in reserve)' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('el dueño activa o desactiva logros y motivación; por defecto, activados (D-130, D-141)', async () => {
    const { user } = await renderAppAs('coach@example.test', '/coach/settings');

    const checkbox = await screen.findByRole('checkbox', {
      name: /Achievements and motivation|Logros y motivación/i,
    });
    expect(checkbox).toBeChecked();

    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it('mientras llegan los ajustes, no enseña valores por defecto: carga', async () => {
    const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
    });
    tenancy.getSettings = () => new Promise(() => undefined);
    await renderApp('/coach/settings', { auth, tenancy });

    expect(await screen.findByRole('heading', { name: 'Training' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'RIR (reps in reserve)' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Achievements and motivation/i })).toBeNull();
  });

  it('si fallan los ajustes, avisa y deja reintentar, sin valores por defecto', async () => {
    const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
    });
    let fail = true;
    const real = tenancy.getSettings.bind(tenancy);
    tenancy.getSettings = (tenantId) => (fail ? Promise.reject(new Error('boom')) : real(tenantId));
    const { user } = await renderApp('/coach/settings', { auth, tenancy });

    // Otras secciones de Ajustes leen los mismos ajustes y también avisan, cada una con su
    // "Reintentar": se mira solo la tarjeta de "Entrenamiento".
    const heading = await screen.findByRole('heading', { name: 'Training' });
    const card = heading.parentElement as HTMLElement;
    expect(await within(card).findByText(/went wrong/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'RIR (reps in reserve)' })).toBeNull();

    fail = false;
    await user.click(within(card).getByRole('button', { name: /Try again|Retry/i }));
    expect(await screen.findByRole('button', { name: 'RIR (reps in reserve)' })).toBeVisible();
  });
});
