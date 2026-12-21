import { describe, expect, it } from 'vitest';

import { memberActionFailure } from './tenancy-failures';

describe('memberActionFailure', () => {
  it.each([
    ['plan_limit_reached', 'plan_full'],
    ['not_allowed', 'not_allowed'],
    ['not_found', 'not_found'],
    ['tenant_inactive', 'tenant_inactive'],
  ] as const)('%s → %s', (message, expected) => {
    expect(memberActionFailure({ code: 'P0001', message }, 'archive client')).toBe(expected);
  });

  it('lo desconocido sigue siendo error', () => {
    expect(memberActionFailure({ code: 'XX000', message: 'boom' }, 'archive client')).toBe('error');
  });
});
