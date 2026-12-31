import { describe, expect, it, vi } from 'vitest';

import { createGoogleProvider } from '../src/identity/providers/google';
import type { HttpFetch } from '../src/identity/tokenEndpoint';

const NOW_SECONDS = 1_800_000_000;
const attempt = {
  state: 'state-1',
  nonce: 'nonce-1',
  codeVerifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
  redirectUri: 'https://cloud.example/callback/google',
};
const callback = new URLSearchParams({ state: 'state-1', code: 'code-1' });

function idToken(change: Record<string, unknown> = {}): string {
  const payload = btoa(
    JSON.stringify({
      iss: 'https://accounts.google.com',
      aud: 'client-1',
      exp: NOW_SECONDS + 3600,
      iat: NOW_SECONDS,
      nonce: 'nonce-1',
      sub: 'google-subject',
      ...change,
    })
  );

  return `header.${payload.replace(/=+$/, '')}.signature`;
}

function provider(respond: () => Response | Promise<Response>) {
  const fetcher = vi.fn<HttpFetch>(async () => respond());

  return {
    fetcher,
    google: createGoogleProvider({
      clientId: 'client-1',
      clientSecret: 'secret-1',
      fetcher,
      now: () => NOW_SECONDS * 1000,
    }),
  };
}

const granted = (change?: Record<string, unknown>) => () =>
  Response.json({ id_token: idToken(change), access_token: 'unused' });

describe('Google sign-in', () => {
  it('asks for openid only, with PKCE', async () => {
    const { google } = provider(granted());
    const url = new URL(await google.authorizationUrl(attempt));

    expect(google.id).toBe('google');
    expect(google.label).toBe('Google');
    expect(google.revoke).toBeUndefined();
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-1',
      redirect_uri: attempt.redirectUri,
      response_type: 'code',
      scope: 'openid',
      state: 'state-1',
      nonce: 'nonce-1',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
  });

  it('exchanges the code and returns only the subject', async () => {
    const { google, fetcher } = provider(granted());

    await expect(google.verifyCallback(callback, attempt)).resolves.toEqual({
      subject: 'google-subject',
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe('https://oauth2.googleapis.com/token');
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('manual');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init.headers).get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(Object.fromEntries(new URLSearchParams(init.body as string))).toEqual({
      grant_type: 'authorization_code',
      code: 'code-1',
      client_id: 'client-1',
      client_secret: 'secret-1',
      redirect_uri: attempt.redirectUri,
      code_verifier: attempt.codeVerifier,
    });
  });

  it.each([
    ['nonce', { nonce: 'other' }],
    ['audience', { aud: 'other' }],
    ['issuer', { iss: 'https://evil.example' }],
    ['expiry', { exp: NOW_SECONDS - 120 }],
    ['subject', { sub: undefined }],
  ])('rejects a token with a bad %s', async (_, change) => {
    const { google } = provider(granted(change));

    await expect(google.verifyCallback(callback, attempt)).rejects.toMatchObject({
      reason: 'rejected',
    });
  });

  it.each([
    ['access_denied', { state: 'state-1', error: 'access_denied' }, 'cancelled'],
    ['another error', { state: 'state-1', error: 'server_error', code: 'c' }, 'rejected'],
    ['no code', { state: 'state-1' }, 'rejected'],
    ['another state', { state: 'state-2', code: 'code-1' }, 'rejected'],
  ])('stops at the callback for %s', async (_, params, reason) => {
    const { google, fetcher } = provider(granted());

    await expect(google.verifyCallback(new URLSearchParams(params), attempt)).rejects.toMatchObject(
      { reason }
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ['a 4xx', () => Response.json({ error: 'invalid_grant' }, { status: 400 }), 'rejected'],
    ['a 5xx', () => new Response('down', { status: 503 }), 'unavailable'],
    ['a redirect', () => new Response(null, { status: 302 }), 'unavailable'],
    ['invalid JSON', () => new Response('<html>'), 'unavailable'],
    ['a JSON null', () => new Response('null'), 'unavailable'],
    ['a timeout', () => Promise.reject(new DOMException('slow', 'TimeoutError')), 'unavailable'],
    ['a reply without a token', () => Response.json({}), 'rejected'],
  ])('maps %s from the token endpoint', async (_, respond, reason) => {
    const { google } = provider(respond);

    await expect(google.verifyCallback(callback, attempt)).rejects.toMatchObject({
      reason,
      message: reason,
    });
  });
});
