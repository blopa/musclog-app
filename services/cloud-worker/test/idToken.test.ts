import { describe, expect, it } from 'vitest';

import { readIdToken } from '../src/identity/idToken';
import { SignInError } from '../src/identity/provider';

const NOW_SECONDS = 1_800_000_000;
const expected = {
  issuers: ['https://issuer.example', 'issuer.example'],
  audience: 'client-1',
  nonce: 'nonce-1',
  now: () => NOW_SECONDS * 1000,
};
const claims = {
  iss: 'https://issuer.example',
  aud: 'client-1',
  exp: NOW_SECONDS + 600,
  iat: NOW_SECONDS,
  nonce: 'nonce-1',
  sub: 'subject-1',
};

function token(payload: unknown): string {
  const encoded = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return `header.${encoded}.signature`;
}

describe('readIdToken', () => {
  it('returns the subject', () => {
    expect(readIdToken(token(claims), expected)).toBe('subject-1');
  });

  it.each([
    ['the second issuer', { iss: 'issuer.example' }],
    ['an audience array', { aud: ['other', 'client-1'] }],
    ['an expiry inside the leeway', { exp: NOW_SECONDS - 59 }],
    ['an issue time inside the leeway', { iat: NOW_SECONDS + 60 }],
    ['a subject of 255 characters', { sub: 's'.repeat(255) }],
  ])('accepts %s', (_, change) => {
    expect(() => readIdToken(token({ ...claims, ...change }), expected)).not.toThrow();
  });

  it.each([
    ['wrong issuer', { iss: 'https://evil.example' }],
    ['wrong audience', { aud: 'client-2' }],
    ['audience array without ours', { aud: ['client-2'] }],
    ['expired', { exp: NOW_SECONDS - 60 }],
    ['no expiry', { exp: undefined }],
    ['issued in the future', { iat: NOW_SECONDS + 61 }],
    ['no issue time', { iat: undefined }],
    ['wrong nonce', { nonce: 'nonce-2' }],
    ['no subject', { sub: undefined }],
    ['empty subject', { sub: '' }],
    ['numeric subject', { sub: 1 }],
    ['subject too long', { sub: 's'.repeat(256) }],
  ])('rejects %s', (_, change) => {
    expect(() => readIdToken(token({ ...claims, ...change }), expected)).toThrow(
      new SignInError('rejected')
    );
  });

  it.each([undefined, '', 'a.b', 'a.!!!.c', token(null), token('text')])(
    'rejects the malformed token %s',
    (value) => {
      expect(() => readIdToken(value, expected)).toThrow(new SignInError('rejected'));
    }
  );
});
