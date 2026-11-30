import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FlagsSource } from '@/core/flags';
import type { Membership } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

import type { TrialSummaryData } from '../model/trial-summary-schema';

const api = vi.hoisted(() => ({
  fetchTrialSummary: vi.fn<(tenantId: string) => Promise<TrialSummaryData>>(),
  fetchLibraryNames: vi.fn(() => Promise.resolve(new Map())),
}));
vi.mock('../api/trial-summary-api', () => api);

const DAY_MS = 24 * 60 * 60 * 1000;

function renderClientWithTrial(trialEndsAt: string, path = '/client') {
  const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
  const membership: Membership = {
    tenantId: TEST_TENANTS.iron.id,
    role: 'client',
    status: 'active',
    joinedAt: '2026-11-20T10:00:00Z',
    tenantName: TEST_TENANTS.iron.name,
    tenant: TEST_TENANTS.iron,
    trialEndsAt,
  };
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { 'client@example.test': [membership] },
  });
  return renderApp(path, { auth, tenancy });
}

describe('carcasa del cliente en prueba (PR 5.8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchTrialSummary.mockResolvedValue({
      tenant_name: 'Iron Lab',
      contact_link: null,
      trial_started_at: '2026-11-20T10:00:00+00:00',
      trial_ends_at: '2026-11-27T10:00:00+00:00',
      purge_at: null,
      workouts: [],
      body_weights: [],
    });
  });

  it('durante la prueba, el inicio dice cuántos días quedan', async () => {
    await renderClientWithTrial(new Date(Date.now() + 5 * DAY_MS).toISOString());

    expect(await screen.findByText('Trial with Iron Lab · 5 days left')).toBeVisible();
    expect(api.fetchTrialSummary).not.toHaveBeenCalled();
  });

  it('con la prueba caducada, sale la pantalla de cierre y "Training" no se abre', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString());

    expect(
      await screen.findByRole('heading', { name: 'Your trial with Iron Lab has ended' }),
    ).toBeVisible();
    expect(api.fetchTrialSummary).toHaveBeenCalledWith(TEST_TENANTS.iron.id);
    const training = screen.getByRole('link', { name: 'Training' });
    expect(training).toHaveAttribute('aria-disabled', 'true');
    expect(training).not.toHaveAttribute('href');
  });

  it('con la prueba caducada, ir a una pantalla de entreno también lleva al cierre', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString(), '/client/program');

    expect(
      await screen.findByRole('heading', { name: 'Your trial with Iron Lab has ended' }),
    ).toBeVisible();
  });

  it('al pasar a cliente con el código desde el cierre, vuelven los módulos (D-5.8-6)', async () => {
    const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: {
        'client@example.test': [
          {
            tenantId: TEST_TENANTS.iron.id,
            role: 'client',
            status: 'active',
            joinedAt: '2026-11-20T10:00:00Z',
            tenantName: TEST_TENANTS.iron.name,
            tenant: TEST_TENANTS.iron,
            trialEndsAt: new Date(Date.now() - DAY_MS).toISOString(),
          },
        ],
      },
    });
    // Como la base de datos: con la prueba caducada, ningún flag (is_member).
    const flags: FlagsSource = {
      async listEnabledFeatures() {
        const [space] = await tenancy.listMemberships('user-client@example.test');
        const ended = space?.trialEndsAt != null && Date.parse(space.trialEndsAt) <= Date.now();
        return ended ? [] : [...PRODUCT_FEATURES].sort();
      },
    };
    const { user } = await renderApp('/client', { auth, tenancy, flags });

    await user.click(await screen.findByRole('link', { name: 'I have my coach’s code' }));
    await user.type(await screen.findByLabelText("Your coach's code"), 'IRONLAB1');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Join' }));

    // Sin volver a pedir los flags, la barra se quedaba sin "Training".
    const training = await screen.findByRole('link', { name: 'Training' });
    expect(training).toHaveAttribute('href', '/client/program');
    expect(screen.queryByTestId('trial-closing')).toBeNull();
  });

  it('con el consentimiento dado durante la prueba, al pasar a cliente no vuelve a pedirlo (D-5.8-6)', async () => {
    const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: {
        'client@example.test': [
          {
            tenantId: TEST_TENANTS.iron.id,
            role: 'client',
            status: 'active',
            joinedAt: '2026-11-20T10:00:00Z',
            tenantName: TEST_TENANTS.iron.name,
            tenant: TEST_TENANTS.iron,
            trialEndsAt: new Date(Date.now() - DAY_MS).toISOString(),
          },
        ],
      },
    });
    // Como la base de datos: con la prueba caducada, el consentimiento (dado) no se
    // puede leer y llega como 'none' (RLS con is_member).
    const readConsent = tenancy.getHealthConsent.bind(tenancy);
    tenancy.getHealthConsent = async (tenantId, userId) => {
      const [space] = await tenancy.listMemberships(userId);
      const ended = space?.trialEndsAt != null && Date.parse(space.trialEndsAt) <= Date.now();
      return ended ? { status: 'none' } : readConsent(tenantId, userId);
    };
    // Como en la app: lo cargado vale 30 s (con 0 se volvería a pedir solo y el
    // test no vería la caché vieja).
    const { user } = await renderApp('/client/profile', { auth, tenancy, staleTime: 30_000 });
    expect(await screen.findByText(/You haven.t given permission yet/)).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'Today' }));
    await user.click(await screen.findByRole('link', { name: 'I have my coach’s code' }));
    await user.type(await screen.findByLabelText("Your coach's code"), 'IRONLAB1');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Join' }));

    expect(await screen.findByRole('link', { name: 'Training' })).toBeVisible();
    // Con 'none' en caché, la carcasa le volvía a preguntar al entrar.
    expect(screen.queryByRole('heading', { name: 'Your health data' })).toBeNull();
  });

  it('con la prueba caducada, el perfil sí se abre (cuenta, datos y salir)', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString(), '/client/profile');

    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(screen.queryByTestId('trial-closing')).toBeNull();
    // Dar permiso de salud no serviría de nada: no puede apuntar nada.
    expect(screen.queryByRole('button', { name: /Give permission/ })).toBeNull();
  });
});
