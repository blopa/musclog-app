import { base64Url } from '../../encoding';
import { readIdToken } from '../idToken';
import type { SignInProvider } from '../provider';
import {
  type HttpFetch,
  postForm,
  postFormWithoutReply,
  readAuthorizationCode,
} from '../tokenEndpoint';

export interface AppleProviderOptions {
  servicesId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  fetcher: HttpFetch;
  now: () => number;
}

const ISSUER = 'https://appleid.apple.com';
const AUTHORIZATION_ENDPOINT = `${ISSUER}/auth/authorize`;
const TOKEN_ENDPOINT = `${ISSUER}/auth/token`;
const REVOCATION_ENDPOINT = `${ISSUER}/auth/revoke`;
const CLIENT_SECRET_SECONDS = 300;

function encodeSegment(value: object): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function pkcs8Bytes(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem
    .replace(/\\n/g, '\n')
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');

  return Uint8Array.from(atob(body), (character) => character.charCodeAt(0));
}

export function createAppleProvider({
  servicesId,
  teamId,
  keyId,
  privateKey,
  fetcher,
  now,
}: AppleProviderOptions): SignInProvider {
  async function clientSecret(): Promise<string> {
    const issuedAt = Math.floor(now() / 1000);
    const unsigned = `${encodeSegment({ alg: 'ES256', kid: keyId })}.${encodeSegment({
      iss: teamId,
      iat: issuedAt,
      exp: issuedAt + CLIENT_SECRET_SECONDS,
      aud: ISSUER,
      sub: servicesId,
    })}`;
    const key = await crypto.subtle.importKey(
      'pkcs8',
      pkcs8Bytes(privateKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );
    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      new TextEncoder().encode(unsigned)
    );

    return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
  }

  return {
    id: 'apple',
    label: 'Apple',

    async authorizationUrl(attempt) {
      const query = new URLSearchParams({
        client_id: servicesId,
        redirect_uri: attempt.redirectUri,
        response_type: 'code',
        response_mode: 'query',
        state: attempt.state,
        nonce: attempt.nonce,
      });

      return `${AUTHORIZATION_ENDPOINT}?${query}`;
    },

    async verifyCallback(params, attempt) {
      const code = readAuthorizationCode(params, attempt);
      const reply = await postForm(fetcher, TOKEN_ENDPOINT, {
        grant_type: 'authorization_code',
        code,
        client_id: servicesId,
        client_secret: await clientSecret(),
        redirect_uri: attempt.redirectUri,
      });
      const subject = readIdToken(reply.id_token, {
        issuers: [ISSUER],
        audience: servicesId,
        nonce: attempt.nonce,
        now,
      });

      return typeof reply.refresh_token === 'string'
        ? { subject, revocationToken: reply.refresh_token }
        : { subject };
    },

    async revoke(revocationToken) {
      await postFormWithoutReply(fetcher, REVOCATION_ENDPOINT, {
        client_id: servicesId,
        client_secret: await clientSecret(),
        token: revocationToken,
        token_type_hint: 'refresh_token',
      });
    },
  };
}
