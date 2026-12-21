import type { HealthConsentChange, HealthConsentState, TenancySource } from '@/core/tenancy';

import { userIdFor } from './fake-tenancy-data';

// El consentimiento de datos de salud falso (D-126, D-140). Su estado es solo suyo:
// por eso vive aparte del resto de la fuente de espacios falsa.

interface FakeHealthConsentOptions {
  fail: boolean;
  currentEmail: () => string | null;
  initialHealthConsent: HealthConsentState;
}

export function createFakeHealthConsent({
  fail,
  currentEmail,
  initialHealthConsent,
}: FakeHealthConsentOptions): Pick<
  TenancySource,
  'getHealthConsent' | 'grantHealthConsent' | 'withdrawHealthConsent'
> & {
  readonly healthConsentCalls: { granted: number; withdrawn: number };
  failNextHealthConsentChange(reason: Exclude<HealthConsentChange, 'ok'>): void;
} {
  // Por usuario y negocio, como la tabla health_consents.
  const consents = new Map<string, HealthConsentState>();
  const consentCalls = { granted: 0, withdrawn: 0 };
  let nextConsentFailure: Exclude<HealthConsentChange, 'ok'> | null = null;
  const consentKey = (tenantId: string, userId: string) => `${tenantId}/${userId}`;
  const takeConsentFailure = (): HealthConsentChange | null => {
    const failure = nextConsentFailure;
    nextConsentFailure = null;
    return failure;
  };
  const currentUserId = () => userIdFor(currentEmail() ?? '');

  return {
    getHealthConsent(tenantId, userId) {
      if (fail) {
        return Promise.reject(new Error('Could not load health consent: fake failure'));
      }
      return Promise.resolve(consents.get(consentKey(tenantId, userId)) ?? initialHealthConsent);
    },

    grantHealthConsent(tenantId) {
      const failure = takeConsentFailure();
      if (failure !== null) {
        return Promise.resolve(failure);
      }
      consentCalls.granted += 1;
      consents.set(consentKey(tenantId, currentUserId()), {
        status: 'granted',
        grantedAt: '2026-11-23T10:00:00Z',
        textVersion: '2026-11-draft',
      });
      return Promise.resolve('ok');
    },

    withdrawHealthConsent(tenantId) {
      const failure = takeConsentFailure();
      if (failure !== null) {
        return Promise.resolve(failure);
      }
      consentCalls.withdrawn += 1;
      consents.set(consentKey(tenantId, currentUserId()), {
        status: 'withdrawn',
        withdrawnAt: '2026-11-23T11:00:00Z',
      });
      return Promise.resolve('ok');
    },

    healthConsentCalls: consentCalls,

    failNextHealthConsentChange(reason) {
      nextConsentFailure = reason;
    },
  };
}
