import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

// Un plan sin límite de plazas: el resumen dice cuántos clientes hay, con su plural.
function renderUnlimited(email: string) {
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({ currentEmail: () => auth.currentUser?.email ?? null });
  vi.spyOn(tenancy, 'getPlanLimit').mockResolvedValue({ plan: 'free', maxClients: null });
  return renderApp('/coach/clients', { auth, tenancy });
}

describe('SeatsSummary sin límite de plazas', () => {
  it('con un cliente, en singular', async () => {
    await renderUnlimited('coach@example.test');

    expect(await screen.findByText('1 client · no limit')).toBeVisible();
  });

  it('con varios, en plural', async () => {
    await renderUnlimited('norte-coach@example.test');

    expect(await screen.findByText('2 clients · no limit')).toBeVisible();
  });
});
