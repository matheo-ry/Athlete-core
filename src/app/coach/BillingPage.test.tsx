import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingOverview, CheckoutResult, Invoice, PortalResult } from '@/core/billing';
import type { FlagsSource } from '@/core/flags';
import { MEMBERSHIPS_QUERY_KEY } from '@/core/tenancy';
import type { Membership, TenantStatus } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeFlagsSource } from '@/test/fake-flags-source';
import { PRODUCT_FEATURES } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const brandPrimary = () => document.documentElement.style.getPropertyValue('--brand-primary');

const api = vi.hoisted(() => ({
  fetchBillingOverview: vi.fn<(tenantId: string) => Promise<BillingOverview>>(),
}));
vi.mock('@/core/billing/api/billing-api', () => api);

const checkoutApi = vi.hoisted(() => ({
  startCheckout: vi.fn<(tenantId: string, priceId: string) => Promise<CheckoutResult>>(),
}));
vi.mock('@/core/billing/api/checkout-api', () => checkoutApi);

const portalApi = vi.hoisted(() => ({
  openBillingPortal: vi.fn<(tenantId: string) => Promise<PortalResult>>(),
  fetchInvoices: vi.fn<(tenantId: string) => Promise<Invoice[]>>(),
}));
vi.mock('@/core/billing/api/portal-api', () => portalApi);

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
      id: '33333333-3333-4333-8333-333333333331',
      plan: 'starter',
      max_clients: 10,
      billing_interval: 'month',
      currency: 'EUR',
      amount_cents: 1900,
      tax_behavior: 'exclusive',
    },
    {
      id: '33333333-3333-4333-8333-333333333332',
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

function renderAs(email: string, membership: Membership, path: string, withCheckout = false) {
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { [email]: [membership] },
  });
  // El flag billing_checkout está apagado por defecto (release); aquí se enciende a propósito.
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: withCheckout
      ? [...PRODUCT_FEATURES, 'billing_checkout']
      : PRODUCT_FEATURES,
  });
  return renderApp(path, { auth, tenancy, flags });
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

  it('sin límite de plazas, el número de clientes concuerda en singular y plural', async () => {
    api.fetchBillingOverview.mockResolvedValue({ ...OVERVIEW, seats: { used: 1, max: null } });
    await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');

    const summary = await screen.findByTestId('billing-summary');
    expect(within(summary).getByText('1 client · no limit')).toBeVisible();
  });

  it('con el flag apagado no hay botones para elegir plan', async () => {
    await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');

    await screen.findByTestId('billing-plans');
    expect(screen.queryByRole('button', { name: /Choose/ })).toBeNull();
    expect(checkoutApi.startCheckout).not.toHaveBeenCalled();
  });

  describe('con billing_checkout encendido (PR 5.15)', () => {
    const assign = vi.fn<(url: string) => void>();
    beforeEach(() => {
      assign.mockClear();
      vi.stubGlobal('location', { ...window.location, assign });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('elegir un plan abre el pago del proveedor con el id del precio', async () => {
      checkoutApi.startCheckout.mockResolvedValue({
        status: 'checkout',
        url: 'https://checkout.stripe.com/c/pay/cs_test_1',
      });
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      await user.click(await screen.findByRole('button', { name: 'Choose Starter monthly' }));

      expect(checkoutApi.startCheckout).toHaveBeenCalledWith(
        TEST_TENANTS.iron.id,
        '33333333-3333-4333-8333-333333333331',
      );
      expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1');
      expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull();
    });

    it('cambiar con una suscripción en marcha lo dice y no sale de la web', async () => {
      checkoutApi.startCheckout.mockResolvedValue({ status: 'updated' });
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      await user.click(await screen.findByRole('button', { name: 'Choose Starter yearly' }));

      expect(
        await screen.findByText('Done. Your plan will update in a few seconds.'),
      ).toBeVisible();
      expect(assign).not.toHaveBeenCalled();
    });

    it('el nuevo repaso del resumen (4 s) se cancela al salir de la pantalla', async () => {
      checkoutApi.startCheckout.mockResolvedValue({ status: 'updated' });
      const setSpy = vi.spyOn(window, 'setTimeout');
      const clearSpy = vi.spyOn(window, 'clearTimeout');
      try {
        const { user, unmount } = await renderAs(
          'coach@example.test',
          space('owner', 'active'),
          '/coach/billing',
          true,
        );

        await user.click(await screen.findByRole('button', { name: 'Choose Starter yearly' }));
        await screen.findByText('Done. Your plan will update in a few seconds.');
        const call = setSpy.mock.calls.findIndex(([, delay]) => delay === 4000);
        expect(call).toBeGreaterThanOrEqual(0);
        const timerId: unknown = setSpy.mock.results[call]?.value;

        unmount();

        expect(clearSpy).toHaveBeenCalledWith(timerId);
      } finally {
        setSpy.mockRestore();
        clearSpy.mockRestore();
      }
    });

    it('si la función lo rechaza, lo explica', async () => {
      checkoutApi.startCheckout.mockResolvedValue({ status: 'error', reason: 'not_enough_seats' });
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      await user.click(await screen.findByRole('button', { name: 'Choose Starter monthly' }));

      expect(
        await screen.findByText('That plan has fewer spots than clients you have.'),
      ).toBeVisible();
      expect(assign).not.toHaveBeenCalled();
    });

    it('un plan con menos plazas que clientes no se puede elegir (D-fase5-10)', async () => {
      api.fetchBillingOverview.mockResolvedValue({ ...OVERVIEW, seats: { used: 12, max: 30 } });
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing', true);

      expect(await screen.findByRole('button', { name: 'Choose Starter monthly' })).toBeDisabled();
      expect(screen.getByText('You have 12 clients: this plan has fewer spots.')).toBeVisible();
    });

    it('el plan e intervalo que ya tiene no se pueden elegir otra vez', async () => {
      api.fetchBillingOverview.mockResolvedValue({
        ...OVERVIEW,
        plan: 'starter',
        status: 'active',
        billing_interval: 'month',
      });
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing', true);

      expect(await screen.findByRole('button', { name: 'Choose Starter monthly' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Choose Starter yearly' })).toBeEnabled();
    });
  });

  describe('portal y facturas (PR 5.16)', () => {
    const assign = vi.fn<(url: string) => void>();
    const SUBSCRIBED: BillingOverview = {
      ...OVERVIEW,
      plan: 'starter',
      status: 'active',
      billing_interval: 'month',
    };
    beforeEach(() => {
      assign.mockClear();
      vi.stubGlobal('location', { ...window.location, assign });
      api.fetchBillingOverview.mockResolvedValue(SUBSCRIBED);
      portalApi.fetchInvoices.mockResolvedValue([
        {
          id: 'in_1',
          number: 'ATH-0001',
          created: 1_800_000_000,
          totalCents: 2299,
          currency: 'EUR',
          status: 'paid',
          hostedUrl: 'https://invoice.stripe.com/i/x',
        },
      ]);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('con una suscripción y el flag encendido, enseña las facturas y abre el portal', async () => {
      portalApi.openBillingPortal.mockResolvedValue({
        status: 'ok',
        url: 'https://billing.stripe.com/p/session/x',
      });
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      const list = await screen.findByTestId('invoice-list');
      expect(within(list).getByText('ATH-0001')).toBeVisible();
      expect(within(list).getByText('€22.99')).toBeVisible();
      expect(within(list).getByRole('link', { name: 'View invoice' })).toHaveAttribute(
        'href',
        'https://invoice.stripe.com/i/x',
      );

      await user.click(screen.getByRole('button', { name: 'Manage my subscription' }));
      expect(portalApi.openBillingPortal).toHaveBeenCalledWith(TEST_TENANTS.iron.id);
      expect(assign).toHaveBeenCalledWith('https://billing.stripe.com/p/session/x');
    });

    it('si el portal falla, lo dice y no sale de la web', async () => {
      portalApi.openBillingPortal.mockResolvedValue({ status: 'error', reason: 'no_customer' });
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      await user.click(await screen.findByRole('button', { name: 'Manage my subscription' }));

      expect(await screen.findByText(/have a subscription to manage yet/)).toBeVisible();
      expect(assign).not.toHaveBeenCalled();
    });

    it.each(['past_due', 'canceled'] as const)(
      'suspendido y con la suscripción en %s, el dueño sigue viendo "Gestionar" para regularizar el pago',
      async (subscriptionStatus) => {
        api.fetchBillingOverview.mockResolvedValue({ ...SUBSCRIBED, status: subscriptionStatus });
        await renderAs('coach@example.test', space('owner', 'suspended'), '/coach/billing', true);

        expect(await screen.findByTestId('tenant-status-notice')).toBeVisible();
        expect(await screen.findByTestId('billing-manage')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Manage my subscription' })).toBeEnabled();
      },
    );

    it('sin facturas, lo dice (estado vacío)', async () => {
      portalApi.fetchInvoices.mockResolvedValue([]);
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing', true);

      expect(await screen.findByText('No invoices yet.')).toBeVisible();
      expect(screen.queryByTestId('invoice-list')).toBeNull();
    });

    it('si las facturas fallan, lo dice y "Try again" las vuelve a pedir (estado de error)', async () => {
      portalApi.fetchInvoices.mockRejectedValueOnce(new Error('boom'));
      const { user } = await renderAs(
        'coach@example.test',
        space('owner', 'active'),
        '/coach/billing',
        true,
      );

      const manage = await screen.findByTestId('billing-manage');
      await user.click(await within(manage).findByRole('button', { name: 'Try again' }));

      expect(await screen.findByTestId('invoice-list')).toBeVisible();
      expect(portalApi.fetchInvoices).toHaveBeenCalledTimes(2);
    });

    it('con el flag apagado, o sin suscripción, no sale nada de esto y no se piden facturas', async () => {
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing');
      await screen.findByTestId('billing-plans');
      expect(screen.queryByTestId('billing-manage')).toBeNull();

      api.fetchBillingOverview.mockResolvedValue(OVERVIEW);
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing', true);
      await screen.findAllByTestId('billing-plans');
      expect(screen.queryByTestId('billing-manage')).toBeNull();
      expect(portalApi.fetchInvoices).not.toHaveBeenCalled();
    });

    it('en la app del móvil no hay portal ni facturas (D-fase5-5)', async () => {
      native.isNative = true;
      await renderAs('coach@example.test', space('owner', 'active'), '/coach/billing', true);

      expect(await screen.findByTestId('billing-managed-on-web')).toBeVisible();
      expect(screen.queryByTestId('billing-manage')).toBeNull();
      expect(portalApi.fetchInvoices).not.toHaveBeenCalled();
    });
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
