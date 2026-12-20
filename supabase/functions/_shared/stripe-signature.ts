// Firma de los avisos de Stripe (webhook), con Web Crypto: sin librerías.
// Stripe manda `Stripe-Signature: t=<segundos>,v1=<hex>[,v1=<hex>…]`; la
// firma es HMAC-SHA256 de `<t>.<cuerpo tal cual>` con el secreto del webhook.
// Pura (recibe la hora y el secreto): la prueba Vitest.

const encoder = new TextEncoder();

/** 5 minutos, como recomienda Stripe: un aviso viejo repetido no vale. */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Compara sin cortar en el primer carácter distinto (no filtra por tiempo). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** El cuerpo se firma tal cual llega (bytes), nunca re-codificado desde texto. */
export type SignedPayload = string | Uint8Array;

function toBytes(payload: SignedPayload): Uint8Array {
  return typeof payload === 'string' ? encoder.encode(payload) : payload;
}

export async function signStripePayload(
  payload: SignedPayload,
  timestamp: number,
  secret: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const prefix = encoder.encode(`${timestamp}.`);
  const body = toBytes(payload);
  const message = new Uint8Array(prefix.length + body.length);
  message.set(prefix, 0);
  message.set(body, prefix.length);
  const signature = await crypto.subtle.sign('HMAC', key, message);
  return toHex(signature);
}

interface ParsedHeader {
  timestamp: number;
  signatures: string[];
}

function parseHeader(header: string): ParsedHeader | null {
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [name, ...rest] = part.trim().split('=');
    const value = rest.join('=');
    if (name === 't') {
      timestamp = Number(value);
    } else if (name === 'v1' && value !== '') {
      signatures.push(value);
    }
  }
  if (timestamp === null || !Number.isInteger(timestamp) || signatures.length === 0) {
    return null;
  }
  return { timestamp, signatures };
}

/**
 * ¿Es de Stripe y es reciente? Falla cerrado: sin secreto, sin cabecera o con
 * cualquier dato raro, es que no.
 */
export async function verifyStripeSignature(
  payload: SignedPayload,
  header: string | null,
  secret: string | undefined,
  nowSeconds: number,
  toleranceSeconds: number = SIGNATURE_TOLERANCE_SECONDS,
): Promise<boolean> {
  if (secret === undefined || secret === '' || header === null) {
    return false;
  }
  const parsed = parseHeader(header);
  if (parsed === null) {
    return false;
  }
  if (Math.abs(nowSeconds - parsed.timestamp) > toleranceSeconds) {
    return false;
  }
  const expected = await signStripePayload(payload, parsed.timestamp, secret);
  return parsed.signatures.some((candidate) => safeEqual(candidate, expected));
}
