import { describe, expect, it, vi } from 'vitest';

import { createAccountMethods } from './auth-account';
import type { AuthClient } from './auth-helpers';

// Si el perfil ya se guardó pero la cuenta de Auth (idioma de los emails) no se pudo
// actualizar, el usuario no ve un error: lo suyo está guardado.

function fakeClient(metadataError: { code: string; status: number } | null) {
  const eq = vi.fn(() => Promise.resolve({ error: null }));
  const client = {
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: 'u1' } }, error: null }),
      updateUser: vi.fn(() => Promise.resolve({ error: metadataError })),
    },
    from: () => ({ update: () => ({ eq }) }),
  };
  return { client: client as unknown as AuthClient, updateUser: client.auth.updateUser };
}

describe('updateProfile', () => {
  it('si el perfil se guarda y los metadatos fallan, devuelve éxito', async () => {
    const { client, updateUser } = fakeClient({ code: 'unexpected_failure', status: 500 });
    const result = await createAccountMethods(client).updateProfile({ locale: 'es' });

    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it('con todo bien, éxito', async () => {
    const { client } = fakeClient(null);
    expect(await createAccountMethods(client).updateProfile({ displayName: 'Ana' })).toEqual({
      ok: true,
    });
  });
});
