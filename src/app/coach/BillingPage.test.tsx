import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingOverview } from '@/core/billing';
import type { FlagsSource } from '@/core/flags';
import { MEMBERSHIPS_QUERY_KEY } from '@/core/tenancy';
import type { Membership, TenantStatus } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const brandPrimary = () => document.documentElement.style.getPropertyValue('--brand-primary');

const api = vi.hoisted(() => ({
  fetchBillingOverview: vi.fn<(tenantId: string) => Promise<BillingOverview>>(),
}));
vi.mock('@/core/billing/api/billing-api', () => api);

const native = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isNativeApp: () => native.isNative,
}));

// Datos inventados, como los del seed (P5-D2).
const OVERVIEW: BillingOverview = {
  plan: 'free',
  status: 'none',
  billing_interval: null,
  currency: null,
  current_period_end: null,
  cancel_at_period_end: false,
  seats: { used: 1, max: 3 },
  prices: [
    {
      plan: 'starter',
      max_clients: 10,
      billing_interval: 'month',
      currency: 'EUR',
      amount_cents: 1900,
      tax_behavior: 'exclusive',
    },
    {
      plan: 'starter',
      max_clients: 10,
      billing_interval: 'year',
      currency: 'EUR',
      amount_cents: 19000,
      tax_behavior: 'exclusive',
    },
  ],
};

function space(role: Membership['role'], tenantStatus: TenantStatus): Membership {
  return {
    tenantId: TEST_TENANTS.iron.id,
    role,
    status: 'active',
    joinedAt: '2026-11-01T10:00:00Z',
    tenantName: TEST_TENANTS.iron.name,
    tenant: TEST_TENANTS.iron,
    tenantStatus,
  };
}

function renderAs(email: string, membership: Membership, path: string) {
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { [email]: [membership] },
  });
  return renderApp(path, { auth, tenancy });
}

describe('"Plan y facturación" (PR 5.9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    native.isNative = false;
    api.fetchBillingOverview.mockResolvedValue(OVERVIEW);
  });

  it('en la web, el dueño ve su plan, sus plazas y los precios formateados', async () => {
    await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');

    const summary = await screen.findByTestId('billing-summary');
    expect(within(summary).getByText('Free')).toBeVisible();
    expect(within(summary).getByText('1 of 3 spots used')).toBeVisible();
    const starter = screen.getByTestId('plan-starter');
    expect(within(starter).getByText('€19 / month')).toBeVisible();
    expect(within(starter).getByText('€190 / year · you save €38')).toBeVisible();
    // "Cambiar de plan" existe, pero apagado (flag billing_checkout).
    expect(screen.getByRole('button', { name: 'Change plan' })).toBeDisabled();
    expect(screen.getByText('Coming soon')).toBeVisible();
  });

  it('en la app del móvil no sale ningún precio ni botón de pago (D-fase5-5)', async () => {
    native.isNative = true;
    await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');

    expect(await screen.findByTestId('billing-summary')).toBeVisible();
    expect(screen.getByText('Your plan is managed from the website.')).toBeVisible();
    expect(screen.queryByTestId('billing-plans')).toBeNull();
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull();
  });

  it('con pago pendiente, el dueño ve el aviso arriba', async () => {
    await renderAs('coach@example.test', space('owner', 'past_due'), '/coach');

    expect(await screen.findByTestId('past-due-banner')).toBeVisible();
  });

  it('suspendido, el dueño va a "Plan y facturación" con el aviso', async () => {
    const { router } = await renderAs(
      'coach@example.test',
      space('owner', 'suspended'),
      '/coach/clients',
    );

    expect(await screen.findByTestId('tenant-status-notice')).toHaveTextContent(
      /Your account is paused/,
    );
    expect(router.state.location.pathname).toBe('/coach/billing');
  });

  it('por encima del límite, lo dice sin dar de baja a nadie (D-fase5-10)', async () => {
    api.fetchBillingOverview.mockResolvedValue({ ...OVERVIEW, seats: { used: 4, max: 3 } });
    await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');

    expect(await screen.findByText(/You have 1 client more than your plan allows/)).toBeVisible();
    expect(screen.getByText('4 of 3 spots used')).toBeVisible();
  });

  it('suspendido, el staff ve que la cuenta está en pausa y no se pide la facturación', async () => {
    await renderAs('coach@example.test', space('staff', 'suspended'), '/coach/billing');

    expect(
      await screen.findByRole('heading', { name: 'Iron Lab has their account paused' }),
    ).toBeVisible();
    expect(api.fetchBillingOverview).not.toHaveBeenCalled();
  });
});

describe('lo que ve el cliente según el estado del negocio (PR 5.9)', () => {
  it('suspendido: "[Coach] tiene la cuenta en pausa", con las salidas de D-055', async () => {
    await renderAs('client@example.test', space('client', 'suspended'), '/client');

    expect(
      await screen.findByRole('heading', { name: 'Iron Lab has their account paused' }),
    ).toBeVisible();
    expect(screen.getByLabelText("Your coach's code")).toBeVisible();
    expect(screen.getByRole('link', { name: /Create my business|create/i })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('en pausa, ni la pantalla ni el perfil llevan la marca del coach, y no se ofrece dar permiso', async () => {
    const { router } = await renderAs(
      'client@example.test',
      space('client', 'suspended'),
      '/client',
    );
    await screen.findByRole('heading', { name: 'Iron Lab has their account paused' });
    // Iron Lab es #DC2626; la plataforma, #2563eb.
    expect(brandPrimary()).toBe('#2563eb');

    await router.navigate('/client/profile');
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(brandPrimary()).toBe('#2563eb');
    expect(screen.queryByRole('button', { name: /Give permission/ })).toBeNull();
  });

  it('cuando el negocio vuelve a estar al día, vuelven los módulos y no pide otra vez el consentimiento (D-5.9-6)', async () => {
    let status: TenantStatus = 'suspended';
    const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: { 'client@example.test': [space('client', 'active')] },
    });
    const listMemberships = tenancy.listMemberships.bind(tenancy);
    tenancy.listMemberships = async (userId) =>
      (await listMemberships(userId)).map((item) => ({ ...item, tenantStatus: status }));
    // Como la base de datos: con el negocio en pausa, ni flags ni consentimiento (is_member).
    const readConsent = tenancy.getHealthConsent.bind(tenancy);
    tenancy.getHealthConsent = (tenantId, userId) =>
      status === 'suspended' ? Promise.resolve({ status: 'none' }) : readConsent(tenantId, userId);
    const flags: FlagsSource = {
      listEnabledFeatures: () =>
        Promise.resolve(status === 'suspended' ? [] : [...PRODUCT_FEATURES].sort()),
    };
    // Como en la app: lo cargado vale 30 s (con 0 se volvería a pedir solo).
    const { queryClient } = await renderApp('/client', {
      auth,
      tenancy,
      flags,
      staleTime: 30_000,
    });
    await screen.findByRole('heading', { name: 'Iron Lab has their account paused' });

    // El negocio paga: my_spaces lo dice la próxima vez que se pide.
    status = 'active';
    await queryClient.invalidateQueries({ queryKey: MEMBERSHIPS_QUERY_KEY });

    expect(await screen.findByRole('link', { name: 'Training' })).toBeVisible();
    expect(screen.queryByTestId('tenant-paused')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Your health data' })).toBeNull();
  });

  it('con pago pendiente, el cliente no ve ningún aviso', async () => {
    await renderAs('client@example.test', space('client', 'past_due'), '/client');

    expect(await screen.findByRole('heading', { name: 'Today' })).toBeVisible();
    expect(screen.queryByTestId('tenant-paused')).toBeNull();
    expect(screen.queryByText(/payment/i)).toBeNull();
  });
});
