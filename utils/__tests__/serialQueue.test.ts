import { createKeyedSerialQueue, createSerialQueue } from '@/utils/serialQueue';

describe('createSerialQueue', () => {
  it('runs operations one at a time, in queue order', async () => {
    const queue = createSerialQueue();
    const events: string[] = [];
    let release: () => void = () => undefined;
    const first = queue.run(
      () =>
        new Promise<void>((resolve) => {
          events.push('first start');
          release = () => {
            events.push('first end');
            resolve();
          };
        })
    );
    const second = queue.run(async () => {
      events.push('second');
    });

    await Promise.resolve();
    expect(events).toEqual(['first start']);
    release();
    await Promise.all([first, second]);
    expect(events).toEqual(['first start', 'first end', 'second']);
  });

  it('a rejected operation rejects only its caller and the next one still runs', async () => {
    const queue = createSerialQueue();
    const error = new Error('boom');

    const failing = queue.run(() => Promise.reject(error));
    const next = queue.run(async () => 'ok');

    await expect(failing).rejects.toBe(error);
    await expect(next).resolves.toBe('ok');
  });

  it('reset forgets the waiting tail so new work does not wait for old work', async () => {
    const queue = createSerialQueue();
    let finish: () => void = () => undefined;
    void queue.run(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );

    queue.reset();
    await expect(queue.run(async () => 'fresh')).resolves.toBe('fresh');
    finish();
  });
});

describe('createKeyedSerialQueue', () => {
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  function held(events: string[], name: string) {
    let release: () => void = () => undefined;
    const operation = () =>
      new Promise<void>((resolve) => {
        events.push(`${name} start`);
        release = resolve;
      });

    return { operation, release: () => release() };
  }

  it('makes work wait only for the keys it shares', async () => {
    const queue = createKeyedSerialQueue();
    const events: string[] = [];
    const a = held(events, 'a');
    const both = held(events, 'a+b');
    const other = held(events, 'c');

    const first = queue.run(['a'], a.operation);
    const second = queue.run(['a', 'b'], both.operation);
    const third = queue.run(['c'], other.operation);
    await settle();
    expect(events).toEqual(['a start', 'c start']);

    a.release();
    await settle();
    expect(events).toEqual(['a start', 'c start', 'a+b start']);

    both.release();
    other.release();
    await Promise.all([first, second, third]);
  });

  it('still runs the next operation for a key after a failure', async () => {
    const queue = createKeyedSerialQueue();

    const failing = queue.run(['a'], () => Promise.reject(new Error('boom')));
    const next = queue.run(['a'], async () => 'ok');

    await expect(failing).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });
});
