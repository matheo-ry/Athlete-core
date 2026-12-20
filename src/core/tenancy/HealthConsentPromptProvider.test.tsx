import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { logger } from '../lib';

const grant = vi.fn<() => Promise<'ok' | 'offline' | 'error'>>();

vi.mock('../auth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('./useTenancy', () => ({
  useTenancyContext: () => ({ tenancy: { tenant: { id: 'tenant-1' } } }),
}));
vi.mock('./health-consent-asked', () => ({
  markHealthConsentAsked: vi.fn(),
  useHealthConsentAsked: () => false,
}));
vi.mock('./useHealthConsent', () => ({
  useHealthConsent: () => ({ state: undefined, isGranted: false, grant }),
}));

const { HealthConsentPromptProvider } = await import('./HealthConsentPromptProvider');
const { useHealthConsentPrompt } = await import('./useHealthConsentPrompt');

function wrapper({ children }: { children: ReactNode }) {
  return <HealthConsentPromptProvider>{children}</HealthConsentPromptProvider>;
}

afterEach(() => {
  vi.restoreAllMocks();
  grant.mockReset();
});

describe('HealthConsentPromptProvider', () => {
  it('si dar el consentimiento lanza un error, lo registra y muestra el fallo', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    grant.mockRejectedValue(new Error('network down for ana.prueba@example.com'));
    const { result } = renderHook(() => useHealthConsentPrompt(), { wrapper });

    await act(async () => {
      result.current.dialog.accept();
      await Promise.resolve();
    });

    expect(result.current.dialog.failure).toBe('error');
    expect(result.current.dialog.isPending).toBe(false);
    expect(error).toHaveBeenCalledWith('Health consent grant failed', { errorName: 'Error' });
    expect(JSON.stringify(error.mock.calls)).not.toContain('example.com');
  });
});
