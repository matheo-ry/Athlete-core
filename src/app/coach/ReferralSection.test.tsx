import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingOverview } from '@/core/billing';
import type { ClaimReferralResult, Membership, ReferralOverview } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES, createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const billing = vi.hoisted(() => ({
  fetchBillingOverview: vi.fn<(tenantId: string) => Promise<BillingOverview>>(),
}));
vi.mock('@/core/billing/api/billing-api', () => billing);

const api = vi.hoisted(() => ({
  fetchReferralOverview: vi.fn<(tenantId: string) => Promise<ReferralOverview | null>>(),
  claimReferral: vi.fn<(tenantId: string, code: string) => Promise<ClaimReferralResult>>(),
}));
vi.mock('@/core/tenancy/api/referrals-api', () => api);

const native = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isNativeApp: () => native.isNative,
}));

// Datos inventados.
const BILLING: BillingOverview = {
  plan: 'free',
  status: 'none',
  billing_interval: null,
  currency: null,
  current_period_end: null,
  cancel_at_period_end: false,
  seats: { used: 1, max: 3 },
  prices: [],
};
const OVERVIEW: ReferralOverview = {
  code: 'K7M49XQ2',
  invitedCount: 2,
  balances: [{ currency: 'EUR', balanceCents: 580 }],
  entries: [
    { at: '2026-12-08T10:00:00Z', reason: 'referral_payment', amountCents: 580, currency: 'EUR' },
  ],
  claimed: false,
  canClaim: false,
};

const membership: Membership = {
  tenantId: TEST_TENANTS.iron.id,
  role: 'owner',
  status: 'active',
  joinedAt: '2026-11-01T10:00:00Z',
  tenantName: TEST_TENANTS.iron.name,
  tenant: TEST_TENANTS.iron,
  tenantStatus: 'active',
};

function renderOwner(flagOn: boolean) {
  const email = 'coach@example.test';
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { [email]: [membership] },
  });
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: flagOn ? [...PRODUCT_FEATURES, 'coach_referrals'] : PRODUCT_FEATURES,
  });
  return renderApp('/coach/billing', { auth, tenancy, flags });
}

describe('"Invita a otro coach" (PR 6.7, D-fase6-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    native.isNative = false;
    billing.fetchBillingOverview.mockResolvedValue(BILLING);
    api.fetchReferralOverview.mockResolvedValue(OVERVIEW);
  });

  it('con el flag apagado no sale nada ni se pide nada', async () => {
    await renderOwner(false);
    await screen.findByTestId('billing-summary');
    expect(screen.queryByTestId('referral-section')).toBeNull();
    expect(api.fetchReferralOverview).not.toHaveBeenCalled();
  });

  it('en la web: su código, cuántos entraron y su saldo', async () => {
    await renderOwner(true);
    expect(await screen.findByTestId('referral-code')).toHaveTextContent('K7M4 9XQ2');
    expect(screen.getByTestId('referral-invited')).toHaveTextContent('2 businesses joined');
    const credit = screen.getByTestId('referral-credit');
    expect(credit).toHaveTextContent('€5.80');
    expect(credit).toHaveTextContent('Payment from an invited business');
  });

  it('con la app nativa no enseña ningún importe, solo el código y cuántos entraron', async () => {
    native.isNative = true;
    await renderOwner(true);
    expect(await screen.findByTestId('referral-code')).toBeVisible();
    expect(screen.getByTestId('referral-section')).not.toHaveTextContent('%');
    expect(screen.getByTestId('referral-section')).not.toHaveTextContent(/web/i);
    expect(screen.queryByTestId('referral-credit')).toBeNull();
    expect(screen.getByTestId('referral-section')).not.toHaveTextContent('€');
    expect(screen.getByTestId('referral-section')).not.toHaveTextContent('5.80');
  });

  it('sin plan de pago todavía no hay código', async () => {
    api.fetchReferralOverview.mockResolvedValue({
      ...OVERVIEW,
      code: null,
      balances: [],
      entries: [],
    });
    await renderOwner(true);
    expect(await screen.findByText('Your code appears once your plan is paid.')).toBeVisible();
    expect(screen.getByText('No credit yet.')).toBeVisible();
  });

  it('el campo "Código de otro coach" solo sale mientras se pueda reclamar', async () => {
    await renderOwner(true);
    await screen.findByTestId('referral-code');
    expect(screen.queryByTestId('referral-claim')).toBeNull();
  });

  it('reclamar: un código con mala forma no llama a la base de datos', async () => {
    api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, canClaim: true });
    const { user } = await renderOwner(true);
    await user.type(await screen.findByRole('textbox', { name: 'Code' }), 'ab');
    await user.click(screen.getByRole('button', { name: 'Apply code' }));
    expect(await screen.findByText('Write the code the other coach gave you.')).toBeVisible();
    expect(api.claimReferral).not.toHaveBeenCalled();
  });

  it('reclamar: cada estado tiene su mensaje y el código va limpio', async () => {
    api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, canClaim: true });
    api.claimReferral.mockResolvedValue({ status: 'invalid_code' });
    const { user } = await renderOwner(true);
    await user.type(await screen.findByRole('textbox', { name: 'Code' }), 'k7m4-9xq2');
    await user.click(screen.getByRole('button', { name: 'Apply code' }));
    expect(await screen.findByText('That code does not exist.')).toBeVisible();
    expect(api.claimReferral).toHaveBeenCalledWith(TEST_TENANTS.iron.id, 'K7M49XQ2');
  });

  it('reclamar con éxito lo confirma', async () => {
    api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, canClaim: true });
    api.claimReferral.mockImplementation(() => {
      api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, claimed: true });
      return Promise.resolve({ status: 'claimed' });
    });
    const { user } = await renderOwner(true);
    await user.type(await screen.findByRole('textbox', { name: 'Code' }), 'K7M49XQ2');
    await user.click(screen.getByRole('button', { name: 'Apply code' }));
    expect(await screen.findByText('You joined with another coach’s code.')).toBeVisible();
    expect(screen.queryByTestId('referral-claim')).toBeNull();
  });

  it.each([
    ['already_claimed', 'You already applied a code.'],
    ['not_new_coach', 'first business'],
    ['window_expired', 'have passed'],
    ['already_paid', 'before the first payment'],
  ] as const)(
    'reclamar con %s: el formulario se va pero el mensaje se queda',
    async (status, text) => {
      api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, canClaim: true });
      api.claimReferral.mockImplementation(() => {
        // El refetch ya no deja reclamar: el formulario se desmonta.
        api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, canClaim: false });
        return Promise.resolve({ status });
      });
      const { user } = await renderOwner(true);
      await user.type(await screen.findByRole('textbox', { name: 'Code' }), 'K7M49XQ2');
      await user.click(screen.getByRole('button', { name: 'Apply code' }));
      await vi.waitFor(() => {
        expect(screen.queryByTestId('referral-claim')).toBeNull();
      });
      expect(await screen.findByTestId('referral-claim-note')).toHaveTextContent(
        new RegExp(text, 'i'),
      );
    },
  );

  it('si embajadores está apagado en el servidor, no sale nada ni un error', async () => {
    api.fetchReferralOverview.mockResolvedValue(null);
    await renderOwner(true);
    await screen.findByTestId('billing-summary');
    await vi.waitFor(() => {
      expect(api.fetchReferralOverview).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('referral-section')).toBeNull();
    expect(screen.queryByRole('button', { name: /try again|retry/i })).toBeNull();
  });

  it('si ya reclamó, lo dice y no hay campo', async () => {
    api.fetchReferralOverview.mockResolvedValue({ ...OVERVIEW, claimed: true });
    await renderOwner(true);
    expect(await screen.findByText('You joined with another coach’s code.')).toBeVisible();
    expect(screen.queryByTestId('referral-claim')).toBeNull();
  });

  it('si no carga, deja reintentar', async () => {
    api.fetchReferralOverview.mockRejectedValueOnce(new Error('boom'));
    const { user } = await renderOwner(true);
    const section = await screen.findByTestId('referral-section');
    await user.click(await screen.findByRole('button', { name: /try again|retry/i }));
    expect(await screen.findByTestId('referral-code')).toBeVisible();
    expect(section).toBeVisible();
  });
});
