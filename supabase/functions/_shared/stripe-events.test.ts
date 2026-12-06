import { describe, expect, it } from 'vitest';

import { translateStripeEvent } from './stripe-events.ts';

const TENANT = '11111111-1111-4111-8111-111111111111';

function subscriptionEvent(overrides: Record<string, unknown> = {}, type = 'customer.subscription.updated') {
  return {
    id: 'evt_1',
    type,
    created: 1_800_000_000,
    data: {
      object: {
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: 1_802_000_000,
        metadata: { tenant_id: TENANT },
        items: { data: [{ id: 'si_1', price: { id: 'price_1' } }] },
        ...overrides,
      },
    },
  };
}

describe('translateStripeEvent (PR 5.15)', () => {
  it('traduce un aviso de suscripción a lo que pide la base de datos', () => {
    expect(translateStripeEvent(subscriptionEvent())).toEqual({
      action: 'apply',
      args: {
        eventId: 'evt_1',
        eventType: 'customer.subscription.updated',
        eventCreated: 1_800_000_000,
        tenantId: TENANT,
        subscriptionId: 'sub_1',
        customerId: 'cus_1',
        priceId: 'price_1',
        status: 'active',
        currentPeriodEnd: 1_802_000_000,
        cancelAtPeriodEnd: false,
      },
    });
  });

  it('lee el fin del periodo del primer elemento si la suscripción no lo trae', () => {
    const event = subscriptionEvent({
      current_period_end: undefined,
      items: { data: [{ id: 'si_1', current_period_end: 1_803_000_000, price: { id: 'price_1' } }] },
    });
    const result = translateStripeEvent(event);
    expect(result.action === 'apply' && result.args.currentPeriodEnd).toBe(1_803_000_000);
  });

  it('un borrado es una cancelación, diga lo que diga el estado', () => {
    const result = translateStripeEvent(subscriptionEvent({ status: 'active' }, 'customer.subscription.deleted'));
    expect(result.action === 'apply' && result.args.status).toBe('canceled');
  });

  it('pasa el estado del proveedor tal cual (lo traduce la base de datos)', () => {
    for (const status of ['past_due', 'unpaid', 'incomplete', 'trialing']) {
      const result = translateStripeEvent(subscriptionEvent({ status }));
      expect(result.action === 'apply' && result.args.status).toBe(status);
    }
  });

  it('sin negocio en los metadatos, o con un id que no es uuid, tenantId es null', () => {
    for (const metadata of [{}, { tenant_id: 'no-es-uuid' }, { tenant_id: 42 }]) {
      const result = translateStripeEvent(subscriptionEvent({ metadata }));
      expect(result.action === 'apply' && result.args.tenantId).toBeNull();
    }
  });

  it('ignora lo que no es de suscripción (checkout, facturas…)', () => {
    for (const type of ['checkout.session.completed', 'invoice.paid', 'invoice.payment_failed']) {
      expect(translateStripeEvent({ ...subscriptionEvent(), type })).toEqual({
        action: 'ignore',
        reason: 'unhandled_type',
      });
    }
  });

  it('ignora, sin lanzar, lo que está mal formado', () => {
    for (const bad of [null, 'texto', [], {}, { id: 'e', type: 'customer.subscription.updated' }]) {
      expect(translateStripeEvent(bad).action).toBe('ignore');
    }
    expect(translateStripeEvent(subscriptionEvent({ id: undefined })).action).toBe('ignore');
    expect(translateStripeEvent(subscriptionEvent({ status: undefined })).action).toBe('ignore');
  });
});
