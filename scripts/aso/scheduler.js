/**
 * The one place the ASO tooling decides how fast, how often and how politely it talks to a store.
 * Every network call goes through `scheduler.run(host, task, options)`:
 *
 *   - a response cache (so the same search is never asked twice inside its ttl),
 *   - a request budget per run,
 *   - per-host concurrency and a minimum interval between requests,
 *   - a timeout per attempt,
 *   - retries with exponential backoff and jitter on rate limits (429), server errors and dropped
 *     connections, honouring Retry-After,
 *   - a circuit breaker: a host that keeps answering 403/429 is blocked for the rest of the run.
 *
 * It never works around a refusal (no proxies, no CAPTCHA solving, no header spoofing beyond a plain
 * browser User-Agent): a blocked host is reported as a failed source and the run goes on without it.
 * Time and randomness are injected so the tests need no real waiting.
 */

class BudgetExceededError extends Error {
  constructor(budget) {
    super(`Request budget of ${budget} exhausted for this run.`);
    this.name = 'BudgetExceededError';
    this.code = 'budget';
  }
}

class HostBlockedError extends Error {
  constructor(host, reason) {
    super(`${host} is blocked for this run: ${reason}`);
    this.name = 'HostBlockedError';
    this.code = 'blocked';
    this.host = host;
  }
}

class RequestTimeoutError extends Error {
  constructor(ms) {
    super(`Request timed out after ${ms} ms.`);
    this.name = 'RequestTimeoutError';
    this.code = 'timeout';
  }
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const BLOCKING_STATUS = new Set([403, 429]);
const NETWORK_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ENOTFOUND',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
]);

/** Reads the HTTP status of the error shapes `fetch`, `got` and our own wrappers throw. */
function errorStatus(error) {
  return Number(error?.status ?? error?.statusCode ?? error?.response?.statusCode) || null;
}

function retryAfterMs(error, now) {
  const header = error?.retryAfter ?? error?.response?.headers?.['retry-after'];

  if (header === undefined || header === null) {
    return null;
  }

  const seconds = Number(header);

  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }

  const date = Date.parse(String(header));

  return Number.isNaN(date) ? null : Math.max(0, date - now());
}

function classifyError(error, now = () => Date.now()) {
  const status = errorStatus(error);
  const code = error?.code ?? error?.cause?.code;
  const isTimeout = error instanceof RequestTimeoutError || error?.name === 'TimeoutError';
  const network = NETWORK_CODES.has(code) || isTimeout || error?.name === 'FetchError';

  return {
    status,
    retryable: Boolean((status && RETRYABLE_STATUS.has(status)) || network),
    blocking: Boolean(status && BLOCKING_STATUS.has(status)),
    retryAfterMs: retryAfterMs(error, now),
  };
}

/** 1s, 2s, 4s… capped, with ±25% jitter so parallel runs do not retry in lockstep. */
function backoffDelay(
  attempt,
  { baseDelayMs = 1_000, maxDelayMs = 30_000, random = Math.random } = {}
) {
  const exponential = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);

  return Math.round(exponential * (0.75 + random() * 0.5));
}

function createScheduler({
  hosts = { default: { concurrency: 1, minIntervalMs: 1_000 } },
  budget = Infinity,
  timeoutMs = 20_000,
  retries = 3,
  baseDelayMs = 1_000,
  maxDelayMs = 30_000,
  blockAfter = 3,
  cache = null,
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random = Math.random,
  onEvent = () => {},
} = {}) {
  const state = new Map();
  const stats = { requests: 0, cacheHits: 0, retries: 0, failures: 0, blocked: [] };

  function hostState(host) {
    if (!state.has(host)) {
      state.set(host, {
        active: 0,
        waiters: [],
        nextAllowedAt: 0,
        consecutiveBlocks: 0,
        blockedReason: null,
      });
    }

    return state.get(host);
  }

  const limitsFor = (host) =>
    hosts[host] ?? hosts.default ?? { concurrency: 1, minIntervalMs: 1_000 };

  async function acquire(host) {
    const current = hostState(host);
    const limit = limitsFor(host);

    if (current.active >= (limit.concurrency ?? 1)) {
      await new Promise((resolve) => current.waiters.push(resolve));
    }

    current.active += 1;

    const wait = current.nextAllowedAt - now();

    // Reserve the slot before sleeping, so a second caller queues behind this one.
    current.nextAllowedAt = Math.max(now(), current.nextAllowedAt) + (limit.minIntervalMs ?? 0);

    if (wait > 0) {
      await sleep(wait);
    }
  }

  function release(host) {
    const current = hostState(host);

    current.active -= 1;
    current.waiters.shift()?.();
  }

  async function withTimeout(task) {
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new RequestTimeoutError(timeoutMs));
      }, timeoutMs);
    });

    try {
      return await Promise.race([task({ signal: controller.signal }), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function run(host, task, { cacheKey = null, ttlMs = 0, label = host } = {}) {
    if (cache && cacheKey) {
      const hit = cache.get(`${host}|${cacheKey}`, ttlMs);

      if (hit !== undefined) {
        stats.cacheHits += 1;

        return hit;
      }
    }

    const current = hostState(host);

    if (current.blockedReason) {
      throw new HostBlockedError(host, current.blockedReason);
    }

    let lastError;
    let retryDelay = 0;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      if (stats.requests >= budget) {
        throw new BudgetExceededError(budget);
      }

      await acquire(host);

      try {
        stats.requests += 1;

        const value = await withTimeout(task);

        current.consecutiveBlocks = 0;

        if (cache && cacheKey) {
          cache.set(`${host}|${cacheKey}`, value);
        }

        return value;
      } catch (error) {
        lastError = error;

        const info = classifyError(error, now);

        if (info.blocking) {
          current.consecutiveBlocks += 1;

          if (current.consecutiveBlocks >= blockAfter) {
            current.blockedReason = `answered ${info.status} ${current.consecutiveBlocks} times in a row (${label})`;
            stats.blocked.push(host);
            onEvent({ type: 'blocked', host, reason: current.blockedReason });
            throw new HostBlockedError(host, current.blockedReason);
          }
        }

        if (!info.retryable || attempt === retries) {
          break;
        }

        retryDelay = Math.max(
          info.retryAfterMs ?? 0,
          backoffDelay(attempt, { baseDelayMs, maxDelayMs, random })
        );
        stats.retries += 1;
        onEvent({
          type: 'retry',
          host,
          attempt: attempt + 1,
          delay: retryDelay,
          status: info.status,
          label,
        });
      } finally {
        release(host);
      }

      // Only a retryable failure reaches here; the slot is free while we back off.
      await sleep(retryDelay);
    }

    stats.failures += 1;
    throw lastError;
  }

  return { run, stats, hostState };
}

module.exports = {
  BudgetExceededError,
  HostBlockedError,
  RequestTimeoutError,
  backoffDelay,
  classifyError,
  createScheduler,
};
