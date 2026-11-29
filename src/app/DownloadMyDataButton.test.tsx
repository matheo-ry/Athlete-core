import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type * as Native from '@/core/native';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

const share = vi.hoisted(() => vi.fn());

vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<typeof Native>()),
  shareOrDownloadFile: share,
}));

afterEach(() => {
  share.mockReset();
});

describe('descargar mis datos (D-fase4-10)', () => {
  it('descarga el JSON con el nombre de D-fase4-10 y lo dice', async () => {
    share.mockResolvedValue('downloaded');
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: 'client@example.test' }),
    });

    await user.click(await screen.findByRole('button', { name: 'Download my data' }));

    expect(await screen.findByText('Your data is ready.')).toBeVisible();
    const [blob, name] = share.mock.calls[0] as [Blob, string];
    expect(name).toMatch(/^athlete-core-my-data-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(await blob.text())).toEqual({
      schema_version: 1,
      profile: { email: 'client@example.test' },
    });
  });

  it('si no se puede guardar, enseña el error', async () => {
    share.mockResolvedValue('failed');
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: 'client@example.test' }),
    });

    await user.click(await screen.findByRole('button', { name: 'Download my data' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });

  it('si se cierra el menú de compartir, no dice nada', async () => {
    share.mockResolvedValue('cancelled');
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: 'client@example.test' }),
    });

    await user.click(await screen.findByRole('button', { name: 'Download my data' }));

    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    expect(screen.queryByText('Your data is ready.')).toBeNull();
  });
});
