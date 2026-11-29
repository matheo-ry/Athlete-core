/**
 * Qué secciones tiene cada texto legal y cuántos párrafos tiene cada una. Los
 * textos viven en `app.legal.<documento>.<sección>` (título y `p1`, `p2`…);
 * aquí solo está el orden, para que la página los pinte sin conocerlos.
 * `legal-documents.test.ts` comprueba que esta lista y los textos coinciden.
 */
export type LegalDocument = 'privacy' | 'terms' | 'coachTerms';

export interface LegalSection {
  key: string;
  paragraphs: number;
}

export const LEGAL_DOCUMENTS: Record<LegalDocument, readonly LegalSection[]> = {
  privacy: [
    { key: 'intro', paragraphs: 1 },
    { key: 'controller', paragraphs: 3 },
    { key: 'data', paragraphs: 6 },
    { key: 'purposes', paragraphs: 4 },
    { key: 'coach', paragraphs: 2 },
    { key: 'providers', paragraphs: 6 },
    { key: 'retention', paragraphs: 5 },
    { key: 'rights', paragraphs: 5 },
    { key: 'minors', paragraphs: 2 },
    { key: 'security', paragraphs: 1 },
    { key: 'storage', paragraphs: 1 },
    { key: 'changes', paragraphs: 1 },
  ],
  terms: [
    { key: 'service', paragraphs: 2 },
    { key: 'account', paragraphs: 2 },
    { key: 'training', paragraphs: 2 },
    { key: 'use', paragraphs: 1 },
    { key: 'content', paragraphs: 1 },
    { key: 'price', paragraphs: 1 },
    { key: 'availability', paragraphs: 1 },
    { key: 'ending', paragraphs: 1 },
    { key: 'liability', paragraphs: 1 },
    { key: 'changes', paragraphs: 2 },
  ],
  coachTerms: [
    { key: 'scope', paragraphs: 1 },
    { key: 'business', paragraphs: 3 },
    { key: 'clients', paragraphs: 1 },
    { key: 'ending', paragraphs: 1 },
    { key: 'dpa', paragraphs: 9 },
  ],
};

/** La sección de la política de privacidad que enlaza con "Borrar tu cuenta" (Google Play). */
export const DELETE_ACCOUNT_SECTION = 'rights';

/** Las claves de los párrafos de una sección: `p1`, `p2`… */
export function paragraphKeys(section: LegalSection): string[] {
  return Array.from({ length: section.paragraphs }, (_, index) => `p${index + 1}`);
}
