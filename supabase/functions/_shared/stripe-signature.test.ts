import { describe, expect, it } from 'vitest';

import { signStripePayload, verifyStripeSignature } from './stripe-signature.ts';

// Todo inventado: el secreto no es de ninguna cuenta.
const SECRET = 'whsec_inventado_para_tests';
const BODY = '{"id":"evt_1","type":"customer.subscription.updated"}';
const NOW = 1_800_000_000;

async function header(timestamp: number, body = BODY, secret = SECRET): Promise<string> {
  return `t=${String(timestamp)},v1=${await signStripePayload(body, timestamp, secret)}`;
}

describe('verifyStripeSignature (PR 5.15)', () => {
  it('acepta un aviso bien firmado y reciente', async () => {
    expect(await verifyStripeSignature(BODY, await header(NOW), SECRET, NOW)).toBe(true);
  });

  it('acepta si alguna de las firmas v1 es buena (rotación del secreto)', async () => {
    const good = await signStripePayload(BODY, NOW, SECRET);
    expect(
      await verifyStripeSignature(BODY, `t=${String(NOW)},v1=${'0'.repeat(64)},v1=${good}`, SECRET, NOW),
    ).toBe(true);
  });

  it('firma los bytes exactos: un cuerpo que no es UTF-8 válido sigue verificándose', async () => {
    // 0xff no es UTF-8: leído como texto y vuelto a codificar cambiaría (U+FFFD).
    const bytes = new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]);
    const signature = await signStripePayload(bytes, NOW, SECRET);
    expect(
      await verifyStripeSignature(bytes, `t=${String(NOW)},v1=${signature}`, SECRET, NOW),
    ).toBe(true);
    const asText = new TextDecoder().decode(bytes);
    expect(
      await verifyStripeSignature(asText, `t=${String(NOW)},v1=${signature}`, SECRET, NOW),
    ).toBe(false);
  });

  it('rechaza si el cuerpo cambió un solo carácter', async () => {
    expect(await verifyStripeSignature(`${BODY} `, await header(NOW), SECRET, NOW)).toBe(false);
  });

  it('rechaza una firma hecha con otro secreto', async () => {
    expect(
      await verifyStripeSignature(BODY, await header(NOW, BODY, 'whsec_otro'), SECRET, NOW),
    ).toBe(false);
  });

  it('rechaza un aviso de hace más de 5 minutos (y uno del futuro)', async () => {
    expect(await verifyStripeSignature(BODY, await header(NOW - 301), SECRET, NOW)).toBe(false);
    expect(await verifyStripeSignature(BODY, await header(NOW + 301), SECRET, NOW)).toBe(false);
    expect(await verifyStripeSignature(BODY, await header(NOW - 299), SECRET, NOW)).toBe(true);
  });

  it('falla cerrado: sin secreto, sin cabecera o con cabecera rara', async () => {
    expect(await verifyStripeSignature(BODY, await header(NOW), undefined, NOW)).toBe(false);
    expect(await verifyStripeSignature(BODY, await header(NOW), '', NOW)).toBe(false);
    expect(await verifyStripeSignature(BODY, null, SECRET, NOW)).toBe(false);
    for (const weird of ['', 'v1=abc', `t=${String(NOW)}`, 't=hola,v1=abc', `t=${String(NOW)},v1=`]) {
      expect(await verifyStripeSignature(BODY, weird, SECRET, NOW)).toBe(false);
    }
  });
});
