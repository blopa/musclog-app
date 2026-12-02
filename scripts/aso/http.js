/**
 * Plain HTTP for the public store endpoints, kept separate from the sources so the scheduler can wrap it.
 * A non-2xx answer becomes an error that carries `status` and `retryAfter`, which is what the scheduler
 * reads to decide whether to retry, back off or block a host.
 */

const USER_AGENT = 'Mozilla/5.0 (compatible; MusclogASOResearch/1.0; +https://musclog.app)';

class HttpError extends Error {
  constructor(status, url, retryAfter = null) {
    super(`HTTP ${status} from ${new URL(url).host}`);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function fetchText(url, { signal, headers = {}, fetchImpl = globalThis.fetch } = {}) {
  const response = await fetchImpl(url, {
    signal,
    headers: { 'User-Agent': USER_AGENT, Accept: '*/*', ...headers },
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new HttpError(response.status, url, response.headers?.get?.('retry-after') ?? null);
  }

  return response.text();
}

async function fetchJson(url, options) {
  const text = await fetchText(url, {
    ...options,
    headers: { Accept: 'application/json', ...options?.headers },
  });

  return JSON.parse(text);
}

function queryString(params) {
  return Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

module.exports = { HttpError, USER_AGENT, fetchJson, fetchText, queryString };
