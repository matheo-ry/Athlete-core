import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import type { UploadItem } from '@/core/native';
import { loadAllTranslations } from '@/test/load-translations';

import { WorkoutsService } from './WorkoutsService';

// El aviso de lo que no sube: "Pendiente de subir" y, si el acceso del negocio está en
// pausa, que se subirá cuando vuelva (sin "ya no tienes acceso" ni botón para borrarlo).

const state = vi.hoisted(() => ({ items: [] as UploadItem[], online: true }));

vi.mock('@/core/auth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/core/native', () => ({
  canLogWorkouts: () => true,
  getUploadQueue: () => ({ dismissRejected: vi.fn() }),
  useUploadQueue: () => state.items,
}));
vi.mock('@/core/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useOnlineStatus: () => state.online,
}));
vi.mock('../api/useWorkoutSync', () => ({
  useOfflineSnapshotRefresh: () => vi.fn(),
  useUploadPending: vi.fn(),
}));
vi.mock('./useResumeOnOpen', () => ({ useResumeOnOpen: vi.fn() }));
vi.mock('./useWorkoutLifecycle', () => ({ useWorkoutLifecycle: vi.fn() }));
vi.mock('./TimedOutNotice', () => ({ TimedOutNotice: () => null }));
vi.mock('./RestTimerBar', () => ({ RestTimerBar: () => null }));

function item(overrides: Partial<UploadItem>): UploadItem {
  return {
    id: 'w-1',
    kind: 'workout',
    tenantId: 't1',
    tenantName: 'Iron Lab',
    payload: {},
    revision: 1,
    attempts: 0,
    status: 'pending',
    rejection: null,
    ...overrides,
  };
}

function renderService() {
  render(
    <I18nextProvider i18n={i18n}>
      <WorkoutsService />
    </I18nextProvider>,
  );
}

describe('WorkoutsService · lo pendiente de subir', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('es');
    state.online = true;
    state.items = [];
  });

  it('en pausa por el acceso, avisa de que se subirá al volver y no habla de acceso perdido', () => {
    state.items = [item({ pausedUntil: Date.now() + 1000 })];
    renderService();

    expect(screen.getByRole('status')).toHaveTextContent('Se subirá cuando vuelvas a tener acceso');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('una pausa ya vencida no se enseña como pausa', () => {
    state.items = [item({ attempts: 2, pausedUntil: Date.now() - 1000 })];
    renderService();
    expect(screen.getByRole('status')).toHaveTextContent('Pendiente de subir');
  });

  it('con conexión y recién encolado, no enseña nada', () => {
    state.items = [item({})];
    renderService();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('tras fallar un intento, "Pendiente de subir"', () => {
    state.items = [item({ attempts: 2 })];
    renderService();
    expect(screen.getByRole('status')).toHaveTextContent('Pendiente de subir');
  });
});
