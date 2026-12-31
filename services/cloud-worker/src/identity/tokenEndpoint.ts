import { type SignInAttempt, SignInError } from './provider';

export type HttpFetch = (url: string, init: RequestInit) => Promise<Response>;

const TIMEOUT_MS = 10_000;

export function readAuthorizationCode(params: URLSearchParams, attempt: SignInAttempt): string {
  if (params.get('state') !== attempt.state) {
    throw new SignInError('rejected');
  }

  const error = params.get('error');
  if (error === 'access_denied' || error === 'user_cancelled_authorize') {
    throw new SignInError('cancelled');
  }

  const code = params.get('code');
  if (error !== null || !code) {
    throw new SignInError('rejected');
  }

  return code;
}

async function post(
  fetcher: HttpFetch,
  url: string,
  fields: Record<string, string>
): Promise<Response> {
  let response: Response;
  try {
    response = await fetcher(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
      },
      body: new URLSearchParams(fields).toString(),
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new SignInError('unavailable');
  }

  if (response.status >= 400 && response.status < 500) {
    throw new SignInError('rejected');
  }

  if (!response.ok) {
    throw new SignInError('unavailable');
  }

  return response;
}

export async function postForm(
  fetcher: HttpFetch,
  url: string,
  fields: Record<string, string>
): Promise<Record<string, unknown>> {
  const response = await post(fetcher, url, fields);

  let reply: unknown;
  try {
    reply = await response.json();
  } catch {
    throw new SignInError('unavailable');
  }

  if (typeof reply !== 'object' || reply === null) {
    throw new SignInError('unavailable');
  }

  return reply as Record<string, unknown>;
}

export async function postFormWithoutReply(
  fetcher: HttpFetch,
  url: string,
  fields: Record<string, string>
): Promise<void> {
  await post(fetcher, url, fields);
}
