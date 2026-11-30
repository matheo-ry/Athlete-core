import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

describe('inicio del cliente', () => {
  it('sin ninguna tarjeta (módulos apagados), enseña un estado vacío y no una pantalla en blanco', async () => {
    await renderApp('/client', {
      auth: createFakeAuthService({ signedInAs: 'client@example.test' }),
      flags: createFakeFlagsSource({ [TEST_TENANTS.iron.id]: [] }),
    });

    expect(await screen.findByRole('heading', { name: 'Today' })).toBeVisible();
    expect(await screen.findByText('Nothing for today yet')).toBeVisible();
  });
});
