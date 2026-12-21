import { describe, expect, it, vi } from 'vitest';

import type { UploadSender } from './upload-queue';

vi.mock('@capacitor/preferences', () => ({ Preferences: {} }));

const { createDeviceStore } = await import('./device-store');
const { createUploadQueue, retryDelayMs, MAX_BLOCKING_ATTEMPTS, PAUSED_RETRY_MS } =
  await import('./upload-queue');

const USER = 'user-1';

function memoryStore() {
  const data = new Map<string, string>();
  // Para simular fallos del almacén: lecturas que lanzan o escrituras de una clave que fallan.
  const failures = { reads: false, writesTo: '' };
  const store = createDeviceStore({
    get: (key) =>
      failures.reads
        ? Promise.reject(new Error('read failed'))
        : Promise.resolve(data.get(key) ?? null),
    set: (key, value) => {
      if (failures.writesTo !== '' && key.endsWith(failures.writesTo)) {
        return Promise.reject(new Error('write failed'));
      }
      data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    keys: () => Promise.resolve([...data.keys()]),
  });
  return { store, data, failures };
}

function workout(id: string, sets: number) {
  return { id, kind: 'workout', tenantId: 'tenant-1', tenantName: 'Iron Lab', payload: { sets } };
}

function setup() {
  const { store, data, failures } = memoryStore();
  const queue = createUploadQueue(store);
  const sent: unknown[] = [];
  const answers: Awaited<ReturnType<UploadSender>>[] = [];
  const send: UploadSender = (item) => {
    sent.push(item.payload);
    return Promise.resolve(answers.shift() ?? 'done');
  };
  return { queue, data, failures, sent, answers, senders: { workout: send } };
}

describe('upload queue', () => {
  it('sube lo pendiente en el orden en que se apuntó y vacía la cola', async () => {
    const { queue, sent, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));

    const run = await queue.process(USER, senders);

    expect(sent).toEqual([{ sets: 1 }, { sets: 2 }]);
    expect(run).toEqual({ uploaded: 2, rejected: 0, failedAttempts: null });
    expect(await queue.list(USER)).toEqual([]);
  });

  it('se guarda en el almacén: otra cola sobre el mismo almacén la ve', async () => {
    const { store } = memoryStore();
    await createUploadQueue(store).enqueue(USER, workout('a', 1));

    const items = await createUploadQueue(store).list(USER);

    expect(items.map((item) => item.id)).toEqual(['a']);
  });

  it('si falla, lo deja en la cola, no sube lo de detrás y lo reintenta después', async () => {
    const { queue, sent, answers, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));
    answers.push('retry');

    const failed = await queue.process(USER, senders);

    expect(failed.failedAttempts).toBe(1);
    expect(sent).toEqual([{ sets: 1 }]);
    expect((await queue.list(USER)).map((item) => [item.id, item.attempts])).toEqual([
      ['a', 1],
      ['b', 0],
    ]);

    const retried = await queue.process(USER, senders);

    expect(retried.uploaded).toBe(2);
    expect(sent).toEqual([{ sets: 1 }, { sets: 1 }, { sets: 2 }]);
  });

  it('un error al subir cuenta como fallo para reintentar', async () => {
    const { queue } = setup();
    await queue.enqueue(USER, workout('a', 1));

    const run = await queue.process(USER, { workout: () => Promise.reject(new Error('offline')) });

    expect(run.failedAttempts).toBe(1);
    expect(await queue.list(USER)).toHaveLength(1);
  });

  it('no duplica: volver a encolarlo sustituye la versión anterior en su sitio', async () => {
    const { queue, sent, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 1));
    await queue.enqueue(USER, workout('a', 2));

    const items = await queue.list(USER);
    expect(items.map((item) => [item.id, item.revision])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);

    await queue.process(USER, senders);
    expect(sent).toEqual([{ sets: 2 }, { sets: 1 }]);
  });

  it('lo que cambia mientras se sube no se pierde: se sube también', async () => {
    const { queue, sent } = setup();
    await queue.enqueue(USER, workout('a', 1));
    const send: UploadSender = async (item) => {
      sent.push(item.payload);
      if (item.revision === 1) {
        await queue.enqueue(USER, workout('a', 2));
      }
      return 'done';
    };

    await queue.process(USER, { workout: send });

    expect(sent).toEqual([{ sets: 1 }, { sets: 2 }]);
    expect(await queue.list(USER)).toEqual([]);
  });

  it('dos subidas a la vez no mandan dos veces lo mismo', async () => {
    const { queue, sent, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));

    await Promise.all([queue.process(USER, senders), queue.process(USER, senders)]);

    expect(sent).toEqual([{ sets: 1 }]);
  });

  it('si la base de datos lo rechaza, no lo reintenta, sigue con lo demás y lo guarda para avisar', async () => {
    const { queue, sent, answers, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));
    answers.push('no_access');

    const run = await queue.process(USER, senders);

    expect(run).toEqual({ uploaded: 1, rejected: 1, failedAttempts: null });
    const [rejected, ...rest] = await queue.list(USER);
    expect(rest).toEqual([]);
    expect(rejected).toMatchObject({
      id: 'a',
      status: 'rejected',
      rejection: 'no_access',
      tenantName: 'Iron Lab',
    });

    await queue.process(USER, senders);
    expect(sent).toEqual([{ sets: 1 }, { sets: 2 }]);

    await queue.dismissRejected(USER);
    expect(await queue.list(USER)).toEqual([]);
  });

  it('cada usuario tiene su cola', async () => {
    const { queue, sent, senders } = setup();
    await queue.enqueue('other-user', workout('a', 1));

    await queue.process(USER, senders);

    expect(sent).toEqual([]);
    expect(await queue.list('other-user')).toHaveLength(1);
  });

  it('deja en la cola lo que nadie sabe subir', async () => {
    const { queue } = setup();
    await queue.enqueue(USER, workout('a', 1));

    const run = await queue.process(USER, {});

    expect(run.uploaded).toBe(0);
    expect(await queue.list(USER)).toHaveLength(1);
  });

  it('cerrar sesión la vacía y avisa a quien escucha', async () => {
    const { queue, data } = setup();
    const listener = vi.fn();
    queue.subscribe(listener);
    await queue.enqueue(USER, workout('a', 1));

    await queue.clear(USER);

    expect(await queue.list(USER)).toEqual([]);
    expect(data.size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('removeTenant', () => {
  it('quita lo de ese negocio (pendiente o rechazado) y deja lo de los demás', async () => {
    const { queue } = setup();
    const listener = vi.fn();
    await queue.enqueue(USER, { ...workout('a', 1), tenantId: 'tenant-a' });
    await queue.enqueue(USER, { ...workout('b', 2), tenantId: 'tenant-b' });
    await queue.enqueue(USER, { ...workout('c', 3), tenantId: 'tenant-a' });
    await queue.process(USER, { workout: () => Promise.resolve('no_access') });
    queue.subscribe(listener);

    await queue.removeTenant(USER, 'tenant-a');

    const left = await queue.list(USER);
    expect(left.map((item) => item.id)).toEqual(['b']);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('retryDelayMs', () => {
  it('espera cada vez el doble, hasta 5 minutos', () => {
    expect(retryDelayMs(1)).toBe(5_000);
    expect(retryDelayMs(2)).toBe(10_000);
    expect(retryDelayMs(3)).toBe(20_000);
    expect(retryDelayMs(20)).toBe(300_000);
  });
});

describe('upload queue · robustez', () => {
  it('un elemento dañado no borra el resto de la cola: se aparta y lo demás sigue', async () => {
    const { queue, data, sent, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    const key = [...data.keys()].find((name) => name.endsWith('upload-queue'))!;
    const stored = JSON.parse(data.get(key)!) as unknown[];
    data.set(key, JSON.stringify([...stored, { id: 'roto', kind: 7 }]));

    // La siguiente escritura no borra lo bueno.
    await queue.enqueue(USER, workout('b', 2));

    expect((await queue.list(USER)).map((item) => item.id)).toEqual(['a', 'b']);
    const damagedKey = [...data.keys()].find((name) => name.endsWith('upload-queue.damaged'))!;
    expect(JSON.parse(data.get(damagedKey)!)).toEqual([{ id: 'roto', kind: 7 }]);
    await queue.process(USER, senders);
    expect(sent).toEqual([{ sets: 1 }, { sets: 2 }]);
  });

  it('lo que falla una y otra vez pasa al final y no bloquea para siempre al resto', async () => {
    const { queue, sent, answers, senders } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));
    // 'a' ya lleva casi todos los intentos y vuelve a fallar.
    for (let attempt = 1; attempt < MAX_BLOCKING_ATTEMPTS; attempt += 1) {
      answers.push('retry');
      await queue.process(USER, senders);
    }
    expect(sent.filter((payload) => JSON.stringify(payload) === '{"sets":2}')).toHaveLength(0);

    answers.push('retry');
    const run = await queue.process(USER, senders);

    expect(run.uploaded).toBe(1);
    expect(sent.at(-1)).toEqual({ sets: 2 });
    const left = await queue.list(USER);
    expect(left.map((item) => item.id)).toEqual(['a']);
    expect(left[0]?.attempts).toBe(MAX_BLOCKING_ATTEMPTS);
  });

  describe('acceso en pausa', () => {
    function pausedSetup() {
      let clock = 1_000_000;
      const { store } = memoryStore();
      const queue = createUploadQueue(store, () => clock);
      const sent: string[] = [];
      const answers: Awaited<ReturnType<UploadSender>>[] = [];
      const send: UploadSender = (item) => {
        sent.push(item.id);
        return Promise.resolve(answers.shift() ?? 'done');
      };
      return {
        queue,
        sent,
        answers,
        senders: { workout: send },
        advance: (ms: number) => {
          clock += ms;
        },
      };
    }

    it('se conserva como pendiente, sin gastar intentos ni rechazarlo, y no frena lo demás', async () => {
      const { queue, sent, answers, senders } = pausedSetup();
      await queue.enqueue(USER, workout('a', 1));
      await queue.enqueue(USER, workout('b', 2));
      answers.push('paused');

      const run = await queue.process(USER, senders);

      expect(run).toMatchObject({ uploaded: 1, rejected: 0, failedAttempts: null, paused: true });
      expect(sent).toEqual(['a', 'b']);
      const [paused] = await queue.list(USER);
      expect(paused).toMatchObject({ id: 'a', status: 'pending', attempts: 0, rejection: null });
      expect(paused?.pausedUntil).toBe(1_000_000 + PAUSED_RETRY_MS);
    });

    it('espera 6 horas para volver a intentarlo, sin tope de intentos', async () => {
      const { queue, sent, answers, senders, advance } = pausedSetup();
      await queue.enqueue(USER, workout('a', 1));
      answers.push('paused', 'paused', 'paused');

      for (let round = 0; round < 3; round += 1) {
        await queue.process(USER, senders);
        // Antes de las 6 h no vuelve a llamar al servidor.
        advance(PAUSED_RETRY_MS - 1);
        await queue.process(USER, senders);
        advance(1);
      }

      expect(sent).toEqual(['a', 'a', 'a']);
      expect((await queue.list(USER))[0]).toMatchObject({ status: 'pending', attempts: 0 });

      await queue.process(USER, senders);
      expect(await queue.list(USER)).toEqual([]);
    });
  });

  const queueKey = (data: Map<string, string>) =>
    [...data.keys()].find((name) => name.endsWith('user.' + USER + '.upload-queue'))!;
  const damagedKey = (data: Map<string, string>) =>
    [...data.keys()].find((name) => name.endsWith('upload-queue.damaged'))!;

  it('si la cola no se puede leer, no se reescribe: encolar falla y lo guardado sigue ahí', async () => {
    const { queue, data, failures } = setup();
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));
    const before = data.get(queueKey(data));

    failures.reads = true;
    await expect(queue.enqueue(USER, workout('c', 3))).rejects.toThrow('upload_queue_unreadable');
    failures.reads = false;

    expect(data.get(queueKey(data))).toBe(before);
    expect((await queue.list(USER)).map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('si lo guardado no es JSON, se aparta tal cual y la cola sigue con lo nuevo', async () => {
    const { queue, data } = setup();
    await queue.enqueue(USER, workout('a', 1));
    data.set(queueKey(data), '{no es json');

    await queue.enqueue(USER, workout('b', 2));

    expect(JSON.parse(data.get(damagedKey(data))!)).toEqual(['{no es json']);
    expect((await queue.list(USER)).map((item) => item.id)).toEqual(['b']);
  });

  it('si lo guardado no es una lista, se aparta entero', async () => {
    const { queue, data } = setup();
    await queue.enqueue(USER, workout('a', 1));
    data.set(queueKey(data), JSON.stringify({ id: 'a' }));

    await queue.enqueue(USER, workout('b', 2));

    expect(JSON.parse(data.get(damagedKey(data))!)).toEqual([{ id: 'a' }]);
    expect((await queue.list(USER)).map((item) => item.id)).toEqual(['b']);
  });

  it('si lo dañado no se puede guardar aparte, no se quita de la cola', async () => {
    const { queue, data, failures } = setup();
    await queue.enqueue(USER, workout('a', 1));
    const stored = JSON.parse(data.get(queueKey(data))!) as unknown[];
    const broken = JSON.stringify([...stored, { id: 'roto', kind: 7 }]);
    data.set(queueKey(data), broken);

    failures.writesTo = 'upload-queue.damaged';
    await expect(queue.enqueue(USER, workout('b', 2))).rejects.toThrow(
      'upload_queue_damaged_not_saved',
    );

    expect(data.get(queueKey(data))).toBe(broken);
  });

  it('al reintentar o rechazar lo que estuvo en pausa, se limpia la pausa', async () => {
    let clock = 1_000_000;
    const { store } = memoryStore();
    const queue = createUploadQueue(store, () => clock);
    const answers: Awaited<ReturnType<UploadSender>>[] = [];
    const senders = { workout: () => Promise.resolve(answers.shift() ?? 'done') };
    await queue.enqueue(USER, workout('a', 1));
    await queue.enqueue(USER, workout('b', 2));

    answers.push('paused', 'paused');
    await queue.process(USER, senders);
    expect((await queue.list(USER)).every((item) => item.pausedUntil != null)).toBe(true);

    clock += PAUSED_RETRY_MS;
    answers.push('no_access', 'retry');
    await queue.process(USER, senders);

    const items = await queue.list(USER);
    expect(items.map((item) => [item.id, item.status, item.pausedUntil])).toEqual([
      ['a', 'rejected', null],
      ['b', 'pending', null],
    ]);
  });

  it('al dejar un negocio, también se olvida lo dañado de ese negocio', async () => {
    const { queue, data } = setup();
    await queue.enqueue(USER, workout('a', 1));
    const stored = JSON.parse(data.get(queueKey(data))!) as unknown[];
    data.set(
      queueKey(data),
      JSON.stringify([
        ...stored,
        { id: 'x', kind: 7, tenantId: 'tenant-1' },
        { id: 'y', kind: 7, tenantId: 'tenant-2' },
        { sinSaberDeQuien: true },
      ]),
    );
    await queue.enqueue(USER, workout('b', 2));
    expect(JSON.parse(data.get(damagedKey(data))!)).toHaveLength(3);

    await queue.removeTenant(USER, 'tenant-1');

    expect(JSON.parse(data.get(damagedKey(data))!)).toEqual([
      { id: 'y', kind: 7, tenantId: 'tenant-2' },
      { sinSaberDeQuien: true },
    ]);
  });
});
