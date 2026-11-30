import { describe, expect, it } from 'vitest';

import { parseContactLink, parseContactLinkInput, parseTrialInvite } from './trial-and-contact';

describe('parseTrialInvite', () => {
  it('lee el código de prueba y sus días; sin código, null', () => {
    expect(parseTrialInvite({ code: 'K7M49XQ2', trial_days: 7 })).toEqual({
      code: 'K7M49XQ2',
      days: 7,
    });
    expect(parseTrialInvite(null)).toBeNull();
  });

  it('una prueba de fuera de 7 a 10 días es un error', () => {
    expect(() => parseTrialInvite({ code: 'K7M49XQ2', trial_days: 11 })).toThrow();
  });
});

describe('parseContactLinkInput (D-fase5-13, igual que el check de la base de datos)', () => {
  it('acepta https, tel y mailto', () => {
    for (const link of ['https://wa.me/34600000000', 'tel:+34600000000', 'mailto:c@example.com']) {
      expect(parseContactLinkInput(link)).toEqual({ status: 'ok', value: link });
    }
  });

  it('rechaza lo que no es un enlace de contacto', () => {
    for (const text of ['hola', 'http://example.com', 'javascript:alert(1)', 'wa.me/34600']) {
      expect(parseContactLinkInput(text)).toEqual({ status: 'invalid' });
    }
    expect(parseContactLinkInput(`https://${'a'.repeat(200)}`)).toEqual({ status: 'invalid' });
  });

  it('vacío (o solo espacios) es quitar el contacto', () => {
    expect(parseContactLinkInput('   ')).toEqual({ status: 'ok', value: null });
  });

  it('quita los espacios de los lados', () => {
    expect(parseContactLinkInput('  tel:600  ')).toEqual({ status: 'ok', value: 'tel:600' });
  });
});

describe('parseContactLink', () => {
  it('lee el contacto guardado', () => {
    expect(parseContactLink({ contact_link: 'tel:600' })).toBe('tel:600');
    expect(parseContactLink({ contact_link: null })).toBeNull();
  });
});
