import { act, renderHook, waitFor } from '@testing-library/react';
import type { FormEvent } from 'react';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TERMS_VERSION } from '@/core/auth';
import { i18n } from '@/core/i18n';
import { defaultWeightUnitFor } from '@/core/lib';
import { loadAllTranslations } from '@/test/load-translations';

import { useSignupForm } from './useSignupForm';

const signUp = vi.hoisted(() => ({ mutateAsync: vi.fn(), isPending: false }));
vi.mock('@/core/auth', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useAuthAction: () => signUp,
}));

function wrapper({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

const preventDefault = vi.fn();

function submitEvent(): FormEvent<HTMLFormElement> {
  return { preventDefault } as unknown as FormEvent<HTMLFormElement>;
}

function fillValid(result: { current: ReturnType<typeof useSignupForm> }) {
  act(() => {
    result.current.setName('  Ana Cliente ');
    result.current.setEmail('ana@example.test');
    result.current.setPassword('una-clave-larga-1');
    result.current.setAcceptedTerms(true);
  });
}

describe('useSignupForm (D-040, D-041, D-058, D-060)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('parte del email que llega y sin errores', () => {
    const { result } = renderHook(() => useSignupForm('ana@example.test', vi.fn()), { wrapper });
    expect(result.current.fields.email).toBe('ana@example.test');
    expect(result.current.fieldErrors).toEqual({});
    expect(result.current.failure).toBeNull();
  });

  it('con todo vacío no crea la cuenta y marca los cuatro campos', () => {
    const onCreated = vi.fn();
    const { result } = renderHook(() => useSignupForm('', onCreated), { wrapper });
    const event = submitEvent();

    act(() => {
      result.current.handleSubmit(event);
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(signUp.mutateAsync).not.toHaveBeenCalled();
    expect(Object.keys(result.current.fieldErrors).sort()).toEqual([
      'email',
      'name',
      'password',
      'terms',
    ]);
  });

  it('con datos válidos crea la cuenta con el nombre recortado y la versión de los términos', async () => {
    signUp.mutateAsync.mockResolvedValue({ ok: true });
    const onCreated = vi.fn();
    const { result } = renderHook(() => useSignupForm('', onCreated), { wrapper });
    fillValid(result);

    act(() => {
      result.current.handleSubmit(submitEvent());
    });

    expect(signUp.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ana@example.test',
        displayName: 'Ana Cliente',
        locale: 'en',
        password: 'una-clave-larga-1',
        weightUnit: defaultWeightUnitFor(navigator.language),
        termsVersion: TERMS_VERSION,
      }),
    );
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
  });

  it('si la cuenta no se crea, guarda el motivo y no avisa de que se creó', async () => {
    signUp.mutateAsync.mockResolvedValue({ ok: false, reason: 'account_exists' });
    const onCreated = vi.fn();
    const { result } = renderHook(() => useSignupForm('', onCreated), { wrapper });
    fillValid(result);

    act(() => {
      result.current.handleSubmit(submitEvent());
    });

    await waitFor(() => {
      expect(result.current.failure).toBe('account_exists');
    });
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('currentInput da lo que se guardaría, o null si no vale', () => {
    const { result } = renderHook(() => useSignupForm('', vi.fn()), { wrapper });
    expect(result.current.currentInput()).toBeNull();

    fillValid(result);
    expect(result.current.currentInput()?.email).toBe('ana@example.test');
  });
});
