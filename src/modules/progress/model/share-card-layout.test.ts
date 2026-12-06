import { describe, expect, it } from 'vitest';

import type { CardElement, ShareCardBrand, ShareCardContent } from './share-card-layout';
import { estimateTextWidth, layoutShareCard } from './share-card-layout';

const content: ShareCardContent = {
  headline: 'Récord de peso',
  title: 'Sentadilla',
  value: '100 kg',
  detail: '× 3',
  date: '2 nov 2026',
};
const brand: ShareCardBrand = { name: 'Iron Lab', handle: null, hasLogo: false };

const texts = (elements: CardElement[]) => elements.filter((e) => e.type === 'text');

describe('layoutShareCard', () => {
  it('mide 1080x1920', () => {
    expect(layoutShareCard(content, brand)).toMatchObject({ width: 1080, height: 1920 });
  });

  it('sin logo ni @usuario salen las iniciales y ninguna arroba', () => {
    const { elements } = layoutShareCard(content, brand);
    expect(elements.some((e) => e.type === 'logo')).toBe(false);
    expect(texts(elements).map((e) => e.text)).toContain('IL');
    expect(texts(elements).some((e) => e.text.startsWith('@'))).toBe(false);
  });

  it('con logo y @usuario, los pinta sin duplicar la arroba', () => {
    const { elements } = layoutShareCard(content, {
      ...brand,
      hasLogo: true,
      handle: '@ironlab',
    });
    expect(elements.some((e) => e.type === 'logo')).toBe(true);
    expect(texts(elements).map((e) => e.text)).toContain('@ironlab');
    expect(texts(elements).map((e) => e.text)).not.toContain('IL');
  });

  it('un @usuario vacío, solo espacios o solo arroba no pinta nada', () => {
    for (const handle of ['', '   ', '@', '@@', ' @ ']) {
      const { elements } = layoutShareCard(content, { ...brand, handle });
      expect(texts(elements).some((e) => e.text.startsWith('@'))).toBe(false);
    }
  });

  it('ningún texto se sale del ancho, ni con un nombre de 80 caracteres', () => {
    for (const title of [
      'Press inclinado con mancuernas '.repeat(3).slice(0, 80),
      'x'.repeat(80),
    ]) {
      const { elements } = layoutShareCard(
        { ...content, title, value: '1.234,5 lb × 12' },
        { ...brand, name: 'N'.repeat(40) },
      );
      for (const element of texts(elements)) {
        expect(estimateTextWidth(element.text, element.size)).toBeLessThanOrEqual(element.maxWidth);
      }
    }
  });

  it('un título que no cabe en tres líneas acaba en puntos suspensivos', () => {
    const { elements } = layoutShareCard({ ...content, title: 'x'.repeat(200) }, brand);
    expect(texts(elements).filter((e) => e.text.includes('x'))).toHaveLength(3);
    expect(texts(elements).some((e) => e.text.endsWith('…'))).toBe(true);
  });

  it('omite lo que no hay', () => {
    const { elements } = layoutShareCard(
      { ...content, title: null, detail: null, date: null },
      brand,
    );
    expect(texts(elements).map((e) => e.text)).toEqual([
      'IL',
      'Iron Lab',
      'Récord de peso',
      '100 kg',
    ]);
  });
});
