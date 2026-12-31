import { SignInError } from './provider';

export interface IdTokenExpectation {
  issuers: readonly string[];
  audience: string;
  nonce: string;
  now: () => number;
}

const LEEWAY_SECONDS = 60;
const MAX_SUBJECT_LENGTH = 255;

function decodeClaims(idToken: string): Record<string, unknown> | null {
  const segments = idToken.split('.');
  if (segments.length !== 3) {
    return null;
  }

  try {
    const binary = atob(segments[1]!.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));

    return typeof claims === 'object' && claims !== null
      ? (claims as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

// The signature is not checked: the token comes straight from the token endpoint over TLS
// (OpenID Connect Core 3.1.3.7 rule 6).
export function readIdToken(idToken: unknown, expected: IdTokenExpectation): string {
  const claims = typeof idToken === 'string' ? decodeClaims(idToken) : null;
  if (!claims) {
    throw new SignInError('rejected');
  }

  const { iss, aud, exp, iat, nonce, sub } = claims;
  const nowSeconds = expected.now() / 1000;
  const audiences: unknown[] = Array.isArray(aud) ? aud : [aud];

  if (
    typeof iss !== 'string' ||
    !expected.issuers.includes(iss) ||
    !audiences.includes(expected.audience) ||
    typeof exp !== 'number' ||
    exp + LEEWAY_SECONDS <= nowSeconds ||
    typeof iat !== 'number' ||
    iat - LEEWAY_SECONDS > nowSeconds ||
    nonce !== expected.nonce ||
    typeof sub !== 'string' ||
    sub.length === 0 ||
    sub.length > MAX_SUBJECT_LENGTH
  ) {
    throw new SignInError('rejected');
  }

  return sub;
}
