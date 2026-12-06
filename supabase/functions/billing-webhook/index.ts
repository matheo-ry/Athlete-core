// Edge Function `billing-webhook` (PR 5.15): recibe los avisos de Stripe, comprueba
// su firma y los aplica con `public.billing_apply_event`. Solo conecta Deno con
// `_shared/handlers.ts`, que es lo que prueba Vitest.
//
// Secretos de Supabase (nunca en el repositorio, regla de oro 3):
//   STRIPE_WEBHOOK_SECRET   lo pone el propietario (docs/referencia/guia-pagos.md §9)
// Que Supabase da solo a la función: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
//
// Stripe no manda sesión de usuario: en `supabase/config.toml` esta función va
// con `verify_jwt = false`. La protege la firma.
import { handleWebhook } from '../_shared/handlers.ts';
import { callRpc } from '../_shared/postgrest.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response> | Response): void;
};

Deno.serve((request) => {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return handleWebhook(request, {
    webhookSecret: Deno.env.get('STRIPE_WEBHOOK_SECRET'),
    nowSeconds: () => Math.floor(Date.now() / 1000),
    applyEvent: async (args) => {
      const result = await callRpc(
        { url, apiKey: serviceKey, bearer: serviceKey, fetchFn: fetch },
        'billing_apply_event',
        {
          p_event_id: args.eventId,
          p_event_type: args.eventType,
          p_event_created: args.eventCreated,
          p_tenant_id: args.tenantId,
          p_subscription_id: args.subscriptionId,
          p_customer_id: args.customerId,
          p_price_id: args.priceId,
          p_status: args.status,
          p_current_period_end: args.currentPeriodEnd,
          p_cancel_at_period_end: args.cancelAtPeriodEnd,
        },
      );
      return typeof result === 'string' ? result : 'unexpected_result';
    },
    log: (message, data) => console.log(message, JSON.stringify(data)),
  });
});
