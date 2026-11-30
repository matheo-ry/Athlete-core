import { describe, expect, it } from 'vitest';

import en from '@/core/i18n/locales/en.json';

import { LEGAL_DOCUMENTS, paragraphKeys } from './legal-documents';
import type { LegalDocument } from './legal-documents';

// Si se añade un párrafo a los textos sin añadirlo aquí (o al revés), la página
// lo perdería o enseñaría una clave sin traducir. El test de locales ya
// comprueba que el español tiene las mismas claves que el inglés.
describe('textos legales', () => {
  const documents = Object.keys(LEGAL_DOCUMENTS) as LegalDocument[];

  it.each(documents)('la lista de secciones de %s coincide con los textos', (document) => {
    const texts: Record<string, unknown> = en.app.legal[document];
    const sections = LEGAL_DOCUMENTS[document];

    expect(Object.keys(texts).filter((key) => key !== 'title')).toEqual(
      sections.map((section) => section.key),
    );
    for (const section of sections) {
      expect(Object.keys(texts[section.key] as object)).toEqual([
        'title',
        ...paragraphKeys(section),
      ]);
    }
  });

  it('numera los párrafos desde p1', () => {
    expect(paragraphKeys({ key: 'x', paragraphs: 3 })).toEqual(['p1', 'p2', 'p3']);
  });
});
