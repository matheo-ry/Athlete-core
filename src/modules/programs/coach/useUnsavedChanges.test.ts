import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { newTemplate } from '../model/program-document';
import type { ProgramDocument } from '../model/program-document';
import { readProgramDraft, writeProgramDraft } from '../model/program-draft';
import { useUnsavedChanges } from './useUnsavedChanges';

const router = vi.hoisted(() => ({
  shouldBlock: null as null | ((args: unknown) => boolean),
}));
vi.mock('react-router', () => ({
  useBlocker: (shouldBlock: (args: unknown) => boolean) => {
    router.shouldBlock = shouldBlock;
    return { state: 'unblocked' };
  },
}));
vi.mock('@/core/auth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

const PROGRAM_ID = '00000000-0000-4000-8000-000000000001';

function saved(): ProgramDocument {
  return { ...newTemplate('Casa + Gym', 7), id: PROGRAM_ID, updatedAt: 'v1' };
}

function edited(): ProgramDocument {
  return { ...saved(), name: 'Casa + Gym (editada)' };
}

function location(pathname: string) {
  return { pathname, search: '', hash: '', state: null, key: pathname };
}

describe('useUnsavedChanges: que no se pierdan los cambios sin guardar (D-079)', () => {
  beforeEach(() => {
    localStorage.clear();
    router.shouldBlock = null;
  });

  it('con cambios, los guarda en el dispositivo; sin ellos, borra el borrador', () => {
    const { rerender } = renderHook(
      ({ draft, dirty }) => useUnsavedChanges(saved(), draft, dirty, false),
      { initialProps: { draft: edited(), dirty: true } },
    );
    expect(readProgramDraft('user-1', saved())?.name).toBe('Casa + Gym (editada)');

    rerender({ draft: saved(), dirty: false });
    expect(readProgramDraft('user-1', saved())).toBeNull();
  });

  it('al volver a abrir la rutina ofrece recuperar el borrador y no lo toca hasta elegir', () => {
    writeProgramDraft('user-1', edited());
    const { result } = renderHook(() => useUnsavedChanges(saved(), saved(), false, false));

    expect(result.current.recovered?.name).toBe('Casa + Gym (editada)');
    // Hasta que se elige, el borrador sigue guardado aunque no haya cambios.
    expect(readProgramDraft('user-1', saved())).not.toBeNull();

    act(() => {
      result.current.resolveRecovery(true);
    });
    expect(result.current.recovered).toBeNull();
    expect(readProgramDraft('user-1', saved())).toBeNull();
  });

  it('"Recuperar" quita la oferta sin borrar el borrador', () => {
    writeProgramDraft('user-1', edited());
    // Con los cambios recuperados (dirty=true) el efecto de guardado vuelve a
    // escribir el borrador, así que lo que se comprueba es que "Recuperar" no
    // llama a borrar: un borrado accidental se vería en removeItem.
    const { result } = renderHook(() => useUnsavedChanges(saved(), edited(), true, false));
    expect(result.current.recovered).not.toBeNull();
    const remove = vi.spyOn(Storage.prototype, 'removeItem');

    act(() => {
      result.current.resolveRecovery(false);
    });

    expect(result.current.recovered).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(readProgramDraft('user-1', saved())?.name).toBe('Casa + Gym (editada)');
    remove.mockRestore();
  });

  it('forget borra el borrador (lo guardado ya está en la base de datos)', () => {
    writeProgramDraft('user-1', edited());
    const { result } = renderHook(() => useUnsavedChanges(saved(), saved(), false, false));

    act(() => {
      result.current.forget();
    });

    expect(readProgramDraft('user-1', saved())).toBeNull();
  });

  it('un borrador de otra versión guardada de la rutina no se ofrece', () => {
    writeProgramDraft('user-1', edited());
    const newer = { ...saved(), updatedAt: 'v2' };
    const { result } = renderHook(() => useUnsavedChanges(newer, newer, false, false));
    expect(result.current.recovered).toBeNull();
  });

  it('el aviso del navegador al cerrar solo está puesto mientras hay cambios', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { rerender, unmount } = renderHook(
      ({ dirty }) => useUnsavedChanges(saved(), saved(), dirty, false),
      { initialProps: { dirty: false } },
    );
    expect(add).not.toHaveBeenCalledWith('beforeunload', expect.anything());

    rerender({ dirty: true });
    expect(add).toHaveBeenCalledWith('beforeunload', expect.anything());

    unmount();
    expect(remove).toHaveBeenCalledWith('beforeunload', expect.anything());
    add.mockRestore();
    remove.mockRestore();
  });

  it('pregunta al salir a otra pantalla con cambios, pero no al guardar ni al cambiar de día', () => {
    const { rerender } = renderHook(
      ({ dirty, isSaving }) => useUnsavedChanges(saved(), saved(), dirty, isSaving),
      { initialProps: { dirty: true, isSaving: false } },
    );
    const otherPage = { currentLocation: location('/a'), nextLocation: location('/b') };
    const samePage = { currentLocation: location('/a'), nextLocation: location('/a') };
    expect(router.shouldBlock?.(otherPage)).toBe(true);
    expect(router.shouldBlock?.(samePage)).toBe(false);

    rerender({ dirty: true, isSaving: true });
    expect(router.shouldBlock?.(otherPage)).toBe(false);

    rerender({ dirty: false, isSaving: false });
    expect(router.shouldBlock?.(otherPage)).toBe(false);
  });
});
