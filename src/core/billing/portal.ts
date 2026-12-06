import { z } from 'zod';

import { isSafeProviderUrl } from './checkout';

// Portal de facturación y facturas (PR 5.16): lo que contestan las Edge
// Functions `billing-portal` y `billing-invoices`. Lógica pura; se valida todo.

export const PORTAL_FAILURES = [
  'not_allowed',
  'checkout_disabled',
  'no_customer',
  'offline',
  'error',
] as const;

export type PortalFailure = (typeof PORTAL_FAILURES)[number];

export type PortalResult =
  { status: 'ok'; url: string } | { status: 'error'; reason: PortalFailure };

export function parsePortalResponse(data: unknown): PortalResult {
  const parsed = z.object({ url: z.string() }).safeParse(data);
  return parsed.success && isSafeProviderUrl(parsed.data.url)
    ? { status: 'ok', url: parsed.data.url }
    : { status: 'error', reason: 'error' };
}

export function parsePortalFailure(body: unknown): PortalFailure {
  const code =
    typeof body === 'object' && body !== null && 'error' in body
      ? (body as { error?: unknown }).error
      : undefined;
  return (PORTAL_FAILURES as readonly unknown[]).includes(code) ? (code as PortalFailure) : 'error';
}

export const invoiceSchema = z.object({
  id: z.string().min(1),
  number: z.string().nullable(),
  /** Segundos Unix. */
  created: z.number().int(),
  totalCents: z.number().int(),
  currency: z.string().length(3),
  status: z.string(),
  hostedUrl: z.string().nullable(),
});

export type Invoice = z.infer<typeof invoiceSchema>;

/** Solo se enseñan enlaces https a facturas del proveedor. */
export function parseInvoices(data: unknown): Invoice[] {
  const parsed = z.object({ invoices: z.array(invoiceSchema) }).parse(data);
  return parsed.invoices.map((invoice) => ({
    ...invoice,
    hostedUrl:
      invoice.hostedUrl !== null && isSafeProviderUrl(invoice.hostedUrl) ? invoice.hostedUrl : null,
  }));
}
