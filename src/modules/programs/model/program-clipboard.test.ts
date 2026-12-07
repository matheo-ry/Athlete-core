import { describe, expect, it } from 'vitest';

import { readClipboard, writeClipboard } from './program-clipboard';
import type { ProgramClipboard } from './program-clipboard';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

const throwing: Storage = {
  ...memoryStorage(),
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

describe('program-clipboard (PR 2.11, D-080)', () => {
  it('sin nada copiado, devuelve null', () => {
    expect(readClipboard('u', 't', memoryStorage())).toBeNull();
  });

  it('un JSON estropeado es como no tener nada copiado', () => {
    const broken: Storage = { ...memoryStorage(), getItem: () => '{ roto' };

    expect(readClipboard('u', 't', broken)).toBeNull();
  });

  it('un tipo desconocido no pasa la validación', () => {
    const storage = memoryStorage();
    writeClipboard('u', 't', { kind: 'unknown' } as never, storage);

    expect(readClipboard('u', 't', storage)).toBeNull();
  });

  it('si el almacenamiento falla al leer, devuelve null; al escribir, no lanza', () => {
    expect(readClipboard('u', 't', throwing)).toBeNull();
    expect(() => writeClipboard('u', 't', { kind: 'unknown' } as never, throwing)).not.toThrow();
  });

  it('un día válido se lee de vuelta, y solo por su usuario y su negocio', () => {
    const storage = memoryStorage();
    const day: ProgramClipboard = {
      kind: 'day',
      day: {
        id: null,
        dayNumber: 1,
        kind: 'rest',
        name: null,
        subtitle: null,
        place: null,
        exercises: [],
      },
    };
    writeClipboard('u1', 't1', day, storage);

    expect(readClipboard('u1', 't1', storage)).toEqual(day);
    expect(readClipboard('u2', 't1', storage)).toBeNull();
    expect(readClipboard('u1', 't2', storage)).toBeNull();
  });
});
