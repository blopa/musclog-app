import { beforeAll, describe, expect, it, vi } from 'vitest';

import { createAppleProvider } from '../src/identity/providers/apple';
import type { HttpFetch } from '../src/identity/tokenEndpoint';

const NOW_SECONDS = 1_800_000_000;
const attempt = {
  state: 'state-1',
  nonce: 'nonce-1',
  codeVerifier: 'verifier-1',
  redirectUri: 'https://cloud.example/callback/apple',
};
const callback = new URLSearchParams({ state: 'state-1', code: 'code-1' });

let publicKey: CryptoKey;
let pem: string;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  publicKey = pair.publicKey;
  const pkcs8 = (await crypto.subtle.exportKey('pkcs8', pair.privateKey)) as ArrayBuffer;
  const body = btoa(String.fromCharCode(...new Uint8Array(pkcs8))).replace(/.{64}/g, '$&\n');
  pem = `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`;
});

function idToken(change: Record<string, unknown> = {}): string {
  const payload = btoa(
    JSON.stringify({
      iss: 'https://appleid.apple.com',
      aud: 'services-1',
      exp: NOW_SECONDS + 3600,
      iat: NOW_SECONDS,
      nonce: 'nonce-1',
      sub: 'apple-subject',
      ...change,
    })
  );

  return `header.${payload.replace(/=+$/, '')}.signature`;
}

function provider(respond: () => Response | Promise<Response>, privateKey = pem) {
  const fetcher = vi.fn<HttpFetch>(async () => respond());

  return {
    fetcher,
    apple: createAppleProvider({
      servicesId: 'services-1',
      teamId: 'team-1',
      keyId: 'key-1',
      privateKey,
      fetcher,
      now: () => NOW_SECONDS * 1000,
    }),
  };
}

const granted = (change?: Record<string, unknown>) => () =>
  Response.json({ id_token: idToken(change), refresh_token: 'refresh-1' });

function bytes(segment: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(segment.replace(/-/g, '+').replace(/_/g, '/')), (character) =>
    character.charCodeAt(0)
  );
}

async function expectClientSecret(secret: string) {
  const [header, payload, signature] = secret.split('.') as [string, string, string];
  const decode = (segment: string) => JSON.parse(new TextDecoder().decode(bytes(segment)));

  expect(decode(header)).toEqual({ alg: 'ES256', kid: 'key-1' });
  const claims = decode(payload);
  expect(claims).toEqual({
    iss: 'team-1',
    iat: NOW_SECONDS,
    exp: claims.exp,
    aud: 'https://appleid.apple.com',
    sub: 'services-1',
  });
  expect(claims.exp).toBeGreaterThan(NOW_SECONDS);
  expect(claims.exp).toBeLessThanOrEqual(NOW_SECONDS + 600);
  await expect(
    crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      bytes(signature),
      new TextEncoder().encode(`${header}.${payload}`)
    )
  ).resolves.toBe(true);
}

function sentFields(fetcher: ReturnType<typeof provider>['fetcher']) {
  const [url, init] = fetcher.mock.calls[0]!;

  return { url, init, fields: Object.fromEntries(new URLSearchParams(init.body as string)) };
}

describe('Sign in with Apple', () => {
  it('asks for no scope', async () => {
    const { apple } = provider(granted());
    const url = new URL(await apple.authorizationUrl(attempt));

    expect(apple.id).toBe('apple');
    expect(apple.label).toBe('Apple');
    expect(url.origin + url.pathname).toBe('https://appleid.apple.com/auth/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'services-1',
      redirect_uri: attempt.redirectUri,
      response_type: 'code',
      response_mode: 'query',
      state: 'state-1',
      nonce: 'nonce-1',
    });
  });

  it('exchanges the code with a signed client secret', async () => {
    const { apple, fetcher } = provider(granted());

    await expect(apple.verifyCallback(callback, attempt)).resolves.toEqual({
      subject: 'apple-subject',
      revocationToken: 'refresh-1',
    });

    const { url, init, fields } = sentFields(fetcher);
    const { client_secret: secret, ...rest } = fields;
    expect(url).toBe('https://appleid.apple.com/auth/token');
    expect(init.redirect).toBe('manual');
    expect(rest).toEqual({
      grant_type: 'authorization_code',
      code: 'code-1',
      client_id: 'services-1',
      redirect_uri: attempt.redirectUri,
    });
    await expectClientSecret(secret!);
  });

  it('reads a key stored with literal \\n sequences', async () => {
    const { apple, fetcher } = provider(granted(), pem.replace(/\n/g, '\\n'));

    await apple.verifyCallback(callback, attempt);

    await expectClientSecret(sentFields(fetcher).fields.client_secret!);
  });

  it('revokes the refresh token', async () => {
    const { apple, fetcher } = provider(() => new Response(null, { status: 200 }));

    await expect(apple.revoke!('refresh-1')).resolves.toBeUndefined();

    const { url, fields } = sentFields(fetcher);
    const { client_secret: secret, ...rest } = fields;
    expect(url).toBe('https://appleid.apple.com/auth/revoke');
    expect(rest).toEqual({
      client_id: 'services-1',
      token: 'refresh-1',
      token_type_hint: 'refresh_token',
    });
    await expectClientSecret(secret!);
  });

  it.each([
    [400, 'rejected'],
    [503, 'unavailable'],
  ])('reports a revocation answered with %i', async (status, reason) => {
    const { apple } = provider(() => new Response(null, { status }));

    await expect(apple.revoke!('refresh-1')).rejects.toMatchObject({ reason });
  });

  it.each([
    ['nonce', { nonce: 'other' }],
    ['audience', { aud: 'other' }],
    ['issuer', { iss: 'https://evil.example' }],
    ['expiry', { exp: NOW_SECONDS - 120 }],
    ['subject', { sub: undefined }],
  ])('rejects a token with a bad %s', async (_, change) => {
    const { apple } = provider(granted(change));

    await expect(apple.verifyCallback(callback, attempt)).rejects.toMatchObject({
      reason: 'rejected',
    });
  });

  it.each([
    ['user_cancelled_authorize', { error: 'user_cancelled_authorize' }, 'cancelled'],
    ['access_denied', { error: 'access_denied' }, 'cancelled'],
    ['another error', { error: 'invalid_request' }, 'rejected'],
    ['no code', {}, 'rejected'],
    ['another state', { state: 'state-2', code: 'code-1' }, 'rejected'],
  ])('stops at the callback for %s', async (_, params, reason) => {
    const { apple, fetcher } = provider(granted());

    await expect(
      apple.verifyCallback(new URLSearchParams({ state: 'state-1', ...params }), attempt)
    ).rejects.toMatchObject({ reason });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ['a 4xx', () => Response.json({ error: 'invalid_client' }, { status: 401 }), 'rejected'],
    ['a 5xx', () => new Response('down', { status: 500 }), 'unavailable'],
    ['invalid JSON', () => new Response('<html>'), 'unavailable'],
    ['a timeout', () => Promise.reject(new DOMException('slow', 'TimeoutError')), 'unavailable'],
  ])('maps %s from the token endpoint', async (_, respond, reason) => {
    const { apple } = provider(respond);

    await expect(apple.verifyCallback(callback, attempt)).rejects.toMatchObject({ reason });
  });
});
