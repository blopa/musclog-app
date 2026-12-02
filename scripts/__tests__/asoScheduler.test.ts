const scheduler = require('../aso/scheduler') as {
  BudgetExceededError: new (budget: number) => Error;
  HostBlockedError: new (host: string, reason: string) => Error & { host: string; code: string };
  RequestTimeoutError: new (ms: number) => Error & { code: string };
  backoffDelay: (
    attempt: number,
    options?: { baseDelayMs?: number; maxDelayMs?: number; random?: () => number }
  ) => number;
  classifyError: (
    error: unknown,
    now?: () => number
  ) => {
    status: number | null;
    retryable: boolean;
    blocking: boolean;
    retryAfterMs: number | null;
  };
  createScheduler: (options?: SchedulerOptions) => Scheduler;
};

const http = require('../aso/http') as {
  HttpError: new (
    status: number,
    url: string,
    retryAfter?: string | null
  ) => Error & {
    status: number;
  };
};

const store = require('../aso/store') as {
  createMemoryCache: (options?: { now?: () => number }) => MemoryCache;
};

type MemoryCache = {
  get: (key: string, ttlMs: number) => unknown;
  set: (key: string, value: unknown) => void;
};

type SchedulerOptions = {
  hosts?: Record<string, { concurrency?: number; minIntervalMs?: number }>;
  budget?: number;
  timeoutMs?: number;
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  blockAfter?: number;
  cache?: MemoryCache | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  onEvent?: (event: { type: string }) => void;
};

type Scheduler = {
  run: <T>(
    host: string,
    task: (context: { signal: AbortSignal }) => Promise<T>,
    options?: { cacheKey?: string | null; ttlMs?: number; label?: string }
  ) => Promise<T>;
  stats: {
    requests: number;
    cacheHits: number;
    retries: number;
    failures: number;
    blocked: string[];
  };
};

const EPOCH = Date.UTC(2026, 0, 1);

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 20; index += 1) {
    await Promise.resolve();
  }
}

function clock(start = EPOCH) {
  const state = { at: start };

  return {
    now: () => state.at,
    advance: (ms: number) => {
      state.at += ms;
    },
  };
}

function recordingSleep() {
  const sleeps: number[] = [];

  return {
    sleeps,
    sleep: async (ms: number) => {
      sleeps.push(ms);
    },
  };
}

function httpError(status: number, retryAfter: string | null = null) {
  return new http.HttpError(status, 'https://store.example.test/search', retryAfter);
}

const NO_JITTER = () => 0.5;

describe('asoScheduler', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('retries', () => {
    it('retries a transient failure and returns the later success', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      let calls = 0;

      const value = await sched.run('store', async () => {
        calls += 1;

        if (calls === 1) {
          throw httpError(503);
        }

        return 'found';
      });

      expect(value).toBe('found');
      expect(calls).toBe(2);
      expect(sleeps).toEqual([1000]);
      expect(sched.stats.retries).toBe(1);
      expect(sched.stats.requests).toBe(2);
    });

    it('gives up after the configured retries and rethrows the last error', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        retries: 2,
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      const failure = httpError(502);

      await expect(sched.run('store', () => Promise.reject(failure))).rejects.toBe(failure);
      expect(sleeps).toEqual([1000, 2000]);
      expect(sched.stats.failures).toBe(1);
    });

    it('does not retry a 404', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({ sleep, random: NO_JITTER }) as Scheduler;
      let calls = 0;

      await expect(
        sched.run('store', () => {
          calls += 1;

          return Promise.reject(httpError(404));
        })
      ).rejects.toThrow('HTTP 404');
      expect(calls).toBe(1);
      expect(sleeps).toEqual([]);
    });

    it('retries a dropped connection from its network error code', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      let calls = 0;

      const value = await sched.run('store', async () => {
        calls += 1;

        if (calls === 1) {
          throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
        }

        return 'ok';
      });

      expect(value).toBe('ok');
      expect(sleeps).toEqual([1000]);
    });

    it('retries a timed out attempt and succeeds on the next one', async () => {
      const { sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        timeoutMs: 5000,
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      let calls = 0;

      const outcome = sched.run('store', () => {
        calls += 1;

        return calls === 1 ? new Promise<string>(() => {}) : Promise.resolve('late');
      });

      await flushMicrotasks();
      jest.advanceTimersByTime(5000);

      await expect(outcome).resolves.toBe('late');
      expect(calls).toBe(2);
    });
  });

  describe('Retry-After', () => {
    it('honours a Retry-After in seconds when it is longer than the backoff', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      let calls = 0;

      await sched.run('store', async () => {
        calls += 1;

        if (calls === 1) {
          throw httpError(429, '7');
        }

        return 'ok';
      });

      expect(sleeps).toEqual([7000]);
    });

    it('honours a Retry-After given as an HTTP date', async () => {
      const { sleeps, sleep } = recordingSleep();
      const clk = clock();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        now: clk.now,
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      const retryAt = new Date(EPOCH + 5000).toUTCString();
      let calls = 0;

      await sched.run('store', async () => {
        calls += 1;

        if (calls === 1) {
          throw httpError(503, retryAt);
        }

        return 'ok';
      });

      expect(sleeps).toEqual([5000]);
    });
  });

  describe('backoffDelay', () => {
    it('doubles the delay with each attempt', () => {
      const options = { baseDelayMs: 1000, maxDelayMs: 30000, random: NO_JITTER };

      expect(scheduler.backoffDelay(0, options)).toBe(1000);
      expect(scheduler.backoffDelay(1, options)).toBe(2000);
      expect(scheduler.backoffDelay(2, options)).toBe(4000);
    });

    it('caps the exponential delay at maxDelayMs', () => {
      expect(
        scheduler.backoffDelay(10, { baseDelayMs: 1000, maxDelayMs: 30000, random: NO_JITTER })
      ).toBe(30000);
    });

    it('keeps the jittered delay within ±25% of the exponential value', () => {
      const bounds = [0, 0.25, 0.5, 0.75, 0.999].map((value) =>
        scheduler.backoffDelay(0, { baseDelayMs: 1000, random: () => value })
      );

      for (const delay of bounds) {
        expect(delay).toBeGreaterThanOrEqual(750);
        expect(delay).toBeLessThanOrEqual(1250);
      }
      expect(bounds[0]).toBe(750);
      expect(bounds[2]).toBe(1000);
    });
  });

  describe('budget', () => {
    it('throws BudgetExceededError without calling the task once the budget is spent', async () => {
      const sched = scheduler.createScheduler({ budget: 2, random: NO_JITTER }) as Scheduler;
      let calls = 0;
      const task = async () => {
        calls += 1;

        return calls;
      };

      await sched.run('a', task);
      await sched.run('b', task);

      await expect(sched.run('c', task)).rejects.toBeInstanceOf(scheduler.BudgetExceededError);
      expect(calls).toBe(2);
      expect(sched.stats.requests).toBe(2);
    });
  });

  describe('circuit breaker', () => {
    it('blocks a host after blockAfter consecutive 403 answers and leaves other hosts working', async () => {
      const sched = scheduler.createScheduler({
        hosts: {
          bad: { concurrency: 1, minIntervalMs: 0 },
          good: { concurrency: 1, minIntervalMs: 0 },
        },
        retries: 0,
        blockAfter: 3,
        random: NO_JITTER,
      }) as Scheduler;
      const refused = () => Promise.reject(httpError(403));

      await expect(sched.run('bad', refused)).rejects.toThrow('HTTP 403');
      await expect(sched.run('bad', refused)).rejects.toThrow('HTTP 403');
      await expect(sched.run('bad', refused)).rejects.toBeInstanceOf(scheduler.HostBlockedError);

      let blockedCalls = 0;

      await expect(
        sched.run('bad', () => {
          blockedCalls += 1;

          return Promise.resolve('never');
        })
      ).rejects.toBeInstanceOf(scheduler.HostBlockedError);
      expect(blockedCalls).toBe(0);

      await expect(sched.run('good', () => Promise.resolve('ok'))).resolves.toBe('ok');
      expect(sched.stats.blocked).toEqual(['bad']);
    });
  });

  describe('cache', () => {
    it('returns a cached result without calling the task and expires it after the ttl', async () => {
      const clk = clock();
      const cache = store.createMemoryCache({ now: clk.now });
      const sched = scheduler.createScheduler({
        cache,
        now: clk.now,
        random: NO_JITTER,
      }) as Scheduler;
      let calls = 0;
      const task = async () => {
        calls += 1;

        return `result-${calls}`;
      };
      const options = { cacheKey: 'q=running', ttlMs: 1000 };

      await expect(sched.run('search', task, options)).resolves.toBe('result-1');
      await expect(sched.run('search', task, options)).resolves.toBe('result-1');
      expect(calls).toBe(1);
      expect(sched.stats.cacheHits).toBe(1);

      clk.advance(1000);
      await expect(sched.run('search', task, options)).resolves.toBe('result-1');
      expect(calls).toBe(1);

      clk.advance(1);
      await expect(sched.run('search', task, options)).resolves.toBe('result-2');
      expect(calls).toBe(2);
    });

    it('does not cache a failed call', async () => {
      const { sleep } = recordingSleep();
      const cache = store.createMemoryCache();
      const sched = scheduler.createScheduler({
        cache,
        hosts: { search: { concurrency: 1, minIntervalMs: 0 } },
        retries: 0,
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      const options = { cacheKey: 'x', ttlMs: 1000 };

      await expect(
        sched.run('search', () => Promise.reject(httpError(404)), options)
      ).rejects.toThrow();
      await expect(sched.run('search', () => Promise.resolve('fine'), options)).resolves.toBe(
        'fine'
      );
    });
  });

  describe('spacing and concurrency', () => {
    it('spaces requests to one host by minIntervalMs', async () => {
      const { sleeps, sleep } = recordingSleep();
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 5, minIntervalMs: 1000 } },
        now: () => EPOCH,
        sleep,
        random: NO_JITTER,
      }) as Scheduler;
      const task = () => Promise.resolve('ok');

      await sched.run('store', task);
      await sched.run('store', task);
      await sched.run('store', task);

      expect(sleeps).toEqual([1000, 2000]);
    });

    it('queues calls beyond the per-host concurrency limit', async () => {
      const sched = scheduler.createScheduler({
        hosts: { store: { concurrency: 1, minIntervalMs: 0 } },
        random: NO_JITTER,
      }) as Scheduler;
      const started: string[] = [];
      let release: (value: string) => void = () => {};

      const first = sched.run('store', () => {
        started.push('first');

        return new Promise<string>((resolve) => {
          release = resolve;
        });
      });
      const second = sched.run('store', async () => {
        started.push('second');

        return 'second';
      });

      await flushMicrotasks();
      expect(started).toEqual(['first']);

      release('first');
      await expect(first).resolves.toBe('first');
      await expect(second).resolves.toBe('second');
      expect(started).toEqual(['first', 'second']);
    });
  });

  describe('timeout', () => {
    it('surfaces RequestTimeoutError when an attempt never answers', async () => {
      const sched = scheduler.createScheduler({
        timeoutMs: 5000,
        retries: 0,
        random: NO_JITTER,
      }) as Scheduler;

      const outcome = sched
        .run('store', () => new Promise<string>(() => {}))
        .catch((error: unknown) => error);

      await flushMicrotasks();
      jest.advanceTimersByTime(5000);

      const error = await outcome;

      expect(error).toBeInstanceOf(scheduler.RequestTimeoutError);
      expect((error as Error).message).toBe('Request timed out after 5000 ms.');
    });
  });

  describe('classifyError', () => {
    it('marks rate limits and server errors retryable and blocking only for 403 and 429', () => {
      expect(scheduler.classifyError(httpError(429))).toMatchObject({
        status: 429,
        retryable: true,
        blocking: true,
      });
      expect(scheduler.classifyError(httpError(503))).toMatchObject({
        status: 503,
        retryable: true,
        blocking: false,
      });
      expect(scheduler.classifyError(httpError(500))).toMatchObject({ retryable: true });
      expect(scheduler.classifyError(httpError(408))).toMatchObject({ retryable: true });
    });

    it('does not retry a client error and reports a 403 as blocking', () => {
      expect(scheduler.classifyError(httpError(404))).toMatchObject({
        status: 404,
        retryable: false,
        blocking: false,
      });
      expect(scheduler.classifyError(httpError(403))).toMatchObject({
        status: 403,
        retryable: false,
        blocking: true,
      });
    });

    it('marks dropped connections and timeouts retryable without an HTTP status', () => {
      expect(
        scheduler.classifyError(Object.assign(new Error('reset'), { code: 'ECONNRESET' }))
      ).toEqual({ status: null, retryable: true, blocking: false, retryAfterMs: null });
      expect(
        scheduler.classifyError(Object.assign(new Error('x'), { cause: { code: 'ETIMEDOUT' } }))
      ).toMatchObject({ retryable: true });
      expect(scheduler.classifyError(new scheduler.RequestTimeoutError(1000))).toMatchObject({
        retryable: true,
      });
    });

    it('does not retry an unknown error', () => {
      expect(scheduler.classifyError(new Error('bad json'))).toMatchObject({
        status: null,
        retryable: false,
        blocking: false,
      });
    });

    it('reads a Retry-After date relative to the injected clock', () => {
      const clk = clock();
      const error = new http.HttpError(
        429,
        'https://store.example.test/x',
        new Date(EPOCH + 9000).toUTCString()
      );

      expect(scheduler.classifyError(error, clk.now).retryAfterMs).toBe(9000);
    });
  });
});
