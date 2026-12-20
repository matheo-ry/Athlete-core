import type { TenancySource } from '../membership';
import {
  fetchHealthConsent,
  grantHealthConsent,
  withdrawHealthConsent,
} from './health-consent-api';
import { createBrandMethods } from './tenancy-brand';
import { createInviteMethods } from './tenancy-invites';
import { createMemberMethods } from './tenancy-members';
import {
  createTrialInvite,
  fetchContactLink,
  fetchTrialInvite,
  saveContactLink,
} from './trial-and-contact-api';

// El TenancySource real. Cada tema vive en su archivo (invitaciones, miembros,
// marca); los fallos comunes, en tenancy-failures.ts. Aquí se juntan.
export function createSupabaseTenancySource(): TenancySource {
  return {
    ...createInviteMethods(),
    ...createMemberMethods(),
    ...createBrandMethods(),

    getTrialInvite: fetchTrialInvite,
    createTrialInvite,
    getContactLink: fetchContactLink,
    saveContactLink,

    getHealthConsent: fetchHealthConsent,
    grantHealthConsent,
    withdrawHealthConsent,
  };
}
