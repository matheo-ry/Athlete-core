import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp, renderAppAs } from '@/test/render-app';

const DAY_MS = 24 * 60 * 60 * 1000;

function renderNorteCoach(trialEnds: Record<string, string> = {}) {
  const auth = createFakeAuthService({ signedInAs: 'norte-coach@example.test' });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    trialEnds,
  });
  return renderApp('/coach/clients', { auth, tenancy });
}

describe('código de prueba y clientes en prueba (PR 5.7)', () => {
  it('la dueña elige los días, crea el código de prueba y lo ve para compartirlo', async () => {
    const { user } = await renderNorteCoach();

    expect(await screen.findByText(/Trials don.t use up spots on your plan/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: '8 days' }));
    await user.click(screen.getByRole('button', { name: 'Create trial code' }));

    expect(await screen.findByTestId('trial-code')).toBeVisible();
    expect(screen.getByText('8-day trial')).toBeVisible();
    expect(screen.getByRole('button', { name: 'New trial code' })).toBeVisible();
  });

  it('quien está en prueba sale en "Activos" con los días que le quedan y no ocupa plaza', async () => {
    await renderNorteCoach({
      [`${TEST_TENANTS.norte.id}/norte-client@example.test`]: new Date(
        Date.now() + 7 * DAY_MS,
      ).toISOString(),
    });

    const list = await screen.findByRole('list');
    const diego = within(list).getByText('Diego Norte').closest('li');
    expect(diego).not.toBeNull();
    expect(within(diego as HTMLElement).getByText('On trial · 7 days left')).toBeVisible();
    // Dana Dual ocupa plaza; Diego, en prueba, no.
    expect(await screen.findByText('1 of 15 spots')).toBeVisible();
  });

  it('con la prueba terminada dice "Prueba terminada", sin fecha de borrado (D-5.4-6)', async () => {
    await renderNorteCoach({
      [`${TEST_TENANTS.norte.id}/norte-client@example.test`]: new Date(
        Date.now() - DAY_MS,
      ).toISOString(),
    });

    expect(await screen.findByText('Trial ended')).toBeVisible();
    expect(screen.queryByText(/deleted|delete/i)).toBeNull();
  });

  it('el staff, sin código de prueba, lee que lo crea el dueño y no puede crearlo', async () => {
    const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: {
        'coach@example.test': [
          {
            tenantId: TEST_TENANTS.norte.id,
            role: 'staff',
            status: 'active',
            joinedAt: '2026-11-01T10:00:00Z',
            tenantName: TEST_TENANTS.norte.name,
            tenant: TEST_TENANTS.norte,
          },
        ],
      },
    });
    await renderApp('/coach/clients', { auth, tenancy });

    expect(
      await screen.findByText('No trial code yet. The business owner creates it.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create trial code' })).toBeNull();
  });

  it('con todos sus clientes en prueba, "Primeros pasos" también desaparece (D-5.7-6)', async () => {
    const soon = new Date(Date.now() + 7 * DAY_MS).toISOString();
    const auth = createFakeAuthService({ signedInAs: 'norte-coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      trialEnds: {
        [`${TEST_TENANTS.norte.id}/norte-client@example.test`]: soon,
        [`${TEST_TENANTS.norte.id}/dual@example.test`]: soon,
      },
    });
    await renderApp('/coach', { auth, tenancy });

    expect(await screen.findByRole('heading', { name: 'Coach dashboard' })).toBeVisible();
    await screen.findAllByText('Norte Strength');
    expect(screen.queryByRole('heading', { name: 'First steps' })).toBeNull();
  });

  it('con el plan lleno, "Reactivar" está desactivado y explica por qué (D-fase5-10, PR 5.9)', async () => {
    const iron = TEST_TENANTS.iron;
    const base = { joinedAt: '2026-11-01T10:00:00Z', tenantName: iron.name } as const;
    const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: {
        'coach@example.test': [
          { ...base, tenantId: iron.id, role: 'owner', status: 'active', tenant: iron },
        ],
        // Iron Lab tiene 1 plaza (fake-tenancy-source) y ya está ocupada.
        'client@example.test': [
          { ...base, tenantId: iron.id, role: 'client', status: 'active', tenant: iron },
        ],
        'archived@example.test': [
          { ...base, tenantId: iron.id, role: 'client', status: 'archived', tenant: null },
        ],
      },
    });
    await renderApp('/coach/clients/user-archived@example.test', { auth, tenancy });

    // Las plazas se cargan aparte: primero se espera la explicación.
    expect(
      await screen.findByText(
        'Your plan is full: free up a spot (or change your plan) to reactivate this client.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeDisabled();
  });

  it('por encima del límite, dice cuántos sobran sin dar de baja a nadie (D-fase5-10, PR 5.9)', async () => {
    const iron = TEST_TENANTS.iron;
    const base = { joinedAt: '2026-11-01T10:00:00Z', tenantName: iron.name } as const;
    const client = {
      ...base,
      tenantId: iron.id,
      role: 'client',
      status: 'active',
      tenant: iron,
    } as const;
    const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: {
        'coach@example.test': [
          { ...base, tenantId: iron.id, role: 'owner', status: 'active', tenant: iron },
        ],
        // Iron Lab tiene 1 plaza (fake-tenancy-source) y hay 2 clientes activos.
        'client@example.test': [client],
        'norte-client@example.test': [client],
      },
    });
    await renderApp('/coach/clients', { auth, tenancy });

    expect(await screen.findByText(/You have 1 client more than your plan allows/)).toBeVisible();
    expect(screen.getByText('2 of 1 spots')).toBeVisible();
  });

  it('una clienta no ve la pantalla de clientes del coach', async () => {
    await renderAppAs('client@example.test', '/coach/clients');

    expect(screen.queryByText('Trial code')).toBeNull();
  });
});
