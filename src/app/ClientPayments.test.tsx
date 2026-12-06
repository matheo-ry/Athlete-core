import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ClientFee, ClientSubscription } from '@/core/billing';
import { MEMBERSHIPS_QUERY_KEY } from '@/core/tenancy';
import type { Membership, PaymentStatus } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES, createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

// Cuotas de clientes (PR 6.9): lo que ve el cliente avisado o bloqueado, la app
// del móvil (sin importes) y la pantalla del coach. Datos inventados, sin Supabase.

const api = vi.hoisted(() => ({
  fetchClientFees: vi.fn<(tenantId: string) => Promise<ClientFee[]>>(),
  fetchClientSubscriptions: vi.fn<(tenantId: string) => Promise<ClientSubscription[]>>(),
  createClientFee: vi.fn(),
  setClientFeeActive: vi.fn(),
  assignClientFee: vi.fn(),
  fetchBlockUnpaid: vi.fn<(tenantId: string) => Promise<boolean>>(),
  saveBlockUnpaid: vi.fn(),
}));
vi.mock('@/core/billing/api/client-fees-api', () => api);

const native = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isNativeApp: () => native.isNative,
}));

const FEE: ClientFee = {
  id: '44444444-4444-4444-8444-444444444441',
  name: 'Monthly plan',
  amountCents: 4000,
  currency: 'EUR',
  isActive: true,
};

function clientSpace(paymentStatus: PaymentStatus | null, accessBlocked = false): Membership {
  return {
    tenantId: TEST_TENANTS.iron.id,
    role: 'client',
    status: 'active',
    joinedAt: '2026-11-01T10:00:00Z',
    tenantName: TEST_TENANTS.iron.name,
    tenant: TEST_TENANTS.iron,
    tenantStatus: 'active',
    paymentStatus,
    accessBlocked,
  };
}

function ownerSpace(): Membership {
  return { ...clientSpace(null), role: 'owner' };
}

function clientSetup(membership: Membership, flagOn = true) {
  const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { 'client@example.test': [membership] },
  });
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: flagOn ? [...PRODUCT_FEATURES, 'client_payments'] : PRODUCT_FEATURES,
  });
  return { auth, tenancy, flags };
}

function renderClient(membership: Membership, flagOn = true) {
  const setup = clientSetup(membership, flagOn);
  return renderApp('/client', setup);
}

function renderCoach(path: string, flagOn = true) {
  const auth = createFakeAuthService({ signedInAs: 'coach@example.test' });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: {
      'coach@example.test': [ownerSpace()],
      'client@example.test': [clientSpace(null)],
    },
  });
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: flagOn ? [...PRODUCT_FEATURES, 'client_payments'] : PRODUCT_FEATURES,
  });
  return renderApp(path, { auth, tenancy, flags });
}

beforeEach(() => {
  vi.clearAllMocks();
  native.isNative = false;
  api.fetchClientFees.mockResolvedValue([FEE]);
  api.fetchClientSubscriptions.mockResolvedValue([]);
  api.fetchBlockUnpaid.mockResolvedValue(false);
  api.createClientFee.mockResolvedValue('ok');
  api.assignClientFee.mockResolvedValue('ok');
  api.saveBlockUnpaid.mockResolvedValue('ok');
});

afterEach(() => {
  native.isNative = false;
});

describe('el cliente con la cuota atrasada o sin pagar (PR 6.9)', () => {
  it('con el flag apagado no aparece nada', async () => {
    // La base de datos no manda el estado con el flag apagado; aun así, nada se pinta.
    await renderClient(clientSpace(null));

    expect(await screen.findByRole('heading', { name: 'Today' })).toBeVisible();
    expect(screen.queryByTestId('past-due-notice')).toBeNull();
    expect(screen.queryByTestId('payment-blocked')).toBeNull();
  });

  it('past_due: todo funciona y ve un aviso sin importes ni enlaces', async () => {
    await renderClient(clientSpace('past_due'));

    const notice = await screen.findByTestId('past-due-notice');
    expect(notice).toHaveTextContent('Your fee with Iron Lab is late');
    expect(within(notice).queryByRole('link')).toBeNull();
    expect(notice.textContent).not.toMatch(/[€$£]|\d/);
    expect(await screen.findByRole('link', { name: 'Training' })).toBeVisible();
    expect(screen.queryByTestId('payment-blocked')).toBeNull();
  });

  it('unpaid con bloqueo: pantalla de cuota pendiente, sin pago, y su cuenta a mano', async () => {
    await renderClient(clientSpace('unpaid', true));

    expect(
      await screen.findByRole('heading', { name: 'Your access with Iron Lab is on hold' }),
    ).toBeVisible();
    const screenBlock = screen.getByTestId('payment-blocked');
    expect(screenBlock.textContent).not.toMatch(/[€$£]/);
    // Sin botón de pago ni enlace al proveedor; solo las salidas de siempre.
    expect(within(screenBlock).queryByRole('link', { name: /pay|checkout/i })).toBeNull();
    expect(within(screenBlock).getByRole('link', { name: 'My account and my data' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Training' })).toBeNull();
  });

  it('bloqueado, abre su perfil y puede retirar su consentimiento de salud, no darlo (RGPD 7.3)', async () => {
    const setup = clientSetup(clientSpace('unpaid', true));
    const tenancy = createFakeTenancySource({
      currentEmail: () => setup.auth.currentUser?.email ?? null,
      memberships: { 'client@example.test': [clientSpace('unpaid', true)] },
      initialHealthConsent: {
        status: 'granted',
        grantedAt: '2026-11-16T10:00:00Z',
        textVersion: '2026-11-draft',
      },
    });
    const { user } = await renderApp('/client', { auth: setup.auth, tenancy, flags: setup.flags });

    await user.click(
      await within(await screen.findByTestId('payment-blocked')).findByRole('link', {
        name: 'My account and my data',
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Withdraw permission' }));
    await user.click(screen.getByRole('button', { name: 'Withdraw and delete' }));

    await waitFor(() => expect(tenancy.healthConsentCalls.withdrawn).toBe(1));
    // Retirado, ya no puede darlo mientras esté bloqueado.
    expect(await screen.findByText(/Permission withdrawn on/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Give permission' })).toBeNull();
  });

  it('unpaid sin bloqueo: sigue entrando y no ve la pantalla de bloqueo', async () => {
    await renderClient(clientSpace('unpaid', false));

    expect(await screen.findByRole('heading', { name: 'Today' })).toBeVisible();
    expect(screen.queryByTestId('payment-blocked')).toBeNull();
  });

  it('al volver a active, entra sin reiniciar y con sus módulos', async () => {
    let membership = clientSpace('unpaid', true);
    const { tenancy, flags, auth } = clientSetup(membership);
    const listMemberships = tenancy.listMemberships.bind(tenancy);
    tenancy.listMemberships = async (userId) =>
      (await listMemberships(userId)).map(() => membership);
    const { queryClient } = await renderApp('/client', {
      auth,
      tenancy,
      flags: {
        // Como la base de datos: con el bloqueo no hay flags (is_member).
        listEnabledFeatures: (tenantId) =>
          membership.accessBlocked === true
            ? Promise.resolve([])
            : flags.listEnabledFeatures(tenantId),
      },
      staleTime: 30_000,
    });
    await screen.findByRole('heading', { name: 'Your access with Iron Lab is on hold' });

    membership = clientSpace('active', false);
    await queryClient.invalidateQueries({ queryKey: MEMBERSHIPS_QUERY_KEY });

    expect(await screen.findByRole('link', { name: 'Training' })).toBeVisible();
    expect(screen.queryByTestId('payment-blocked')).toBeNull();
  });

  it('en la app del móvil, el aviso sigue sin importes, botones ni enlaces', async () => {
    native.isNative = true;
    await renderClient(clientSpace('past_due'));

    const notice = await screen.findByTestId('past-due-notice');
    expect(notice.textContent).not.toMatch(/[€$£]|\d/);
    expect(within(notice).queryByRole('link')).toBeNull();
    expect(within(notice).queryByRole('button')).toBeNull();
  });
});

describe('las cuotas, del lado del coach (PR 6.9)', () => {
  it('con el flag apagado no hay enlace ni pantalla', async () => {
    const view = await renderCoach('/coach/settings', false);

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Client fees/ })).toBeNull();

    await view.router.navigate('/coach/client-fees');
    await waitFor(() => expect(view.router.state.location.pathname).toBe('/coach/settings'));
  });

  it('en la app del móvil no hay enlace ni pantalla (D-fase6-3)', async () => {
    native.isNative = true;
    const view = await renderCoach('/coach/client-fees');

    await waitFor(() => expect(view.router.state.location.pathname).toBe('/coach/settings'));
    expect(screen.queryByRole('link', { name: /Client fees/ })).toBeNull();
    expect(api.fetchClientFees).not.toHaveBeenCalled();
  });

  it('las cuotas, el estado de cada cliente y conectar la cuenta desactivado', async () => {
    api.fetchClientSubscriptions.mockResolvedValue([
      { clientId: 'x', feeId: FEE.id, status: 'past_due' },
    ]);
    await renderCoach('/coach/client-fees');

    expect(await screen.findByRole('heading', { name: 'Client fees' })).toBeVisible();
    expect(await screen.findByTestId('fee-list')).toHaveTextContent('Monthly plan');
    expect(screen.getByTestId('fee-list')).toHaveTextContent('€40 / month');
    expect(within(screen.getByTestId('client-fees-connect')).getByRole('button')).toBeDisabled();
    expect(await screen.findByTestId('client-fee-list')).toBeVisible();
  });

  it('crea una cuota mensual con su importe en céntimos', async () => {
    const { user } = await renderCoach('/coach/client-fees');

    await user.type(await screen.findByLabelText('Fee name'), 'Duo');
    await user.type(screen.getByLabelText(/Monthly amount/), '39,50');
    await user.click(screen.getByRole('button', { name: 'Create fee' }));

    await waitFor(() =>
      expect(api.createClientFee).toHaveBeenCalledWith(TEST_TENANTS.iron.id, {
        name: 'Duo',
        amountCents: 3950,
        currency: 'EUR',
      }),
    );
  });

  it('un importe que no es válido no llega a la base de datos', async () => {
    const { user } = await renderCoach('/coach/client-fees');

    await user.type(await screen.findByLabelText('Fee name'), 'Duo');
    await user.type(screen.getByLabelText(/Monthly amount/), 'gratis');
    await user.click(screen.getByRole('button', { name: 'Create fee' }));

    expect(await screen.findByText('Write a name and an amount greater than 0.')).toBeVisible();
    expect(api.createClientFee).not.toHaveBeenCalled();
  });

  it('enciende el bloqueo de quien no paga', async () => {
    const { user } = await renderCoach('/coach/client-fees');

    await user.click(await screen.findByLabelText(/Block clients who haven/));

    await waitFor(() =>
      expect(api.saveBlockUnpaid).toHaveBeenCalledWith(TEST_TENANTS.iron.id, true),
    );
  });
});
