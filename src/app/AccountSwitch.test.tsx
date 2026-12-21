import { act, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { DEVICE_DRAFT_PREFIX } from '@/core/lib';
import { getDeviceStore } from '@/core/native';
import { DEFAULT_BRAND } from '@/core/branding';
import {
  readLastSpace,
  rememberCoachIntent,
  rememberLastSpace,
  rememberPendingInvite,
} from '@/core/tenancy';
import { FAKE_CODE, createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

const FIRST = 'client@example.test';
const SECOND = 'nobody-yet@example.test';

// Si la sesión pasa de un usuario a otro sin cerrarse (confirmar un código con otro email),
// el nuevo no debe heredar nada del anterior.
describe('cambio de cuenta sin cerrar sesión', () => {
  it('limpia caché, borradores, código pendiente e intención como al cerrar sesión', async () => {
    const auth = createFakeAuthService({ signedInAs: FIRST });
    const { queryClient } = await renderApp('/client', { auth });
    await screen.findByRole('heading', { name: 'Today' });

    queryClient.setQueryData(['secret-of-first'], { name: 'dato del primero' });
    localStorage.setItem(`${DEVICE_DRAFT_PREFIX}routine`, '{"name":"borrador"}');
    rememberPendingInvite({ code: 'NORTE001', name: 'Norte', branding: DEFAULT_BRAND });
    rememberCoachIntent();
    await getDeviceStore().write('query-cache', { savedAt: 1, state: { queries: [] } });
    rememberLastSpace(`user-${FIRST}`, 'tenant-1');

    await act(async () => {
      await auth.sendPasswordResetCode(SECOND);
      await auth.verifyPasswordResetCode(SECOND, FAKE_CODE);
    });

    expect(queryClient.getQueryData(['secret-of-first'])).toBeUndefined();
    expect(localStorage.getItem(`${DEVICE_DRAFT_PREFIX}routine`)).toBeNull();
    expect(localStorage.getItem('athlete-core.pendingInvite')).toBeNull();
    expect(localStorage.getItem('athlete-core.coachIntent')).toBeNull();
    await waitFor(async () => {
      expect(await getDeviceStore().read('query-cache', z.unknown())).toBeNull();
    });
    expect(readLastSpace(`user-${FIRST}`)).toBeNull();
  });

  it('si la sesión se renueva con el mismo usuario, no se limpia nada', async () => {
    const auth = createFakeAuthService({ signedInAs: FIRST });
    const { queryClient } = await renderApp('/client', { auth });
    await screen.findByRole('heading', { name: 'Today' });
    queryClient.setQueryData(['secret-of-first'], { name: 'dato del primero' });

    await act(async () => {
      await auth.sendPasswordResetCode(FIRST);
      await auth.verifyPasswordResetCode(FIRST, FAKE_CODE);
    });

    expect(queryClient.getQueryData(['secret-of-first'])).toEqual({ name: 'dato del primero' });
  });
});
