import { sha256Base64Url } from '../../encoding';
import { readIdToken } from '../idToken';
import type { SignInProvider } from '../provider';
import { type HttpFetch, postForm, readAuthorizationCode } from '../tokenEndpoint';

export interface GoogleProviderOptions {
  clientId: string;
  clientSecret: string;
  fetcher: HttpFetch;
  now: () => number;
}

const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export function createGoogleProvider({
  clientId,
  clientSecret,
  fetcher,
  now,
}: GoogleProviderOptions): SignInProvider {
  return {
    id: 'google',
    label: 'Google',

    async authorizationUrl(attempt) {
      const query = new URLSearchParams({
        client_id: clientId,
        redirect_uri: attempt.redirectUri,
        response_type: 'code',
        scope: 'openid',
        state: attempt.state,
        nonce: attempt.nonce,
        code_challenge: await sha256Base64Url(attempt.codeVerifier),
        code_challenge_method: 'S256',
        prompt: 'select_account',
      });

      return `${AUTHORIZATION_ENDPOINT}?${query}`;
    },

    async verifyCallback(params, attempt) {
      const reply = await postForm(fetcher, TOKEN_ENDPOINT, {
        grant_type: 'authorization_code',
        code: readAuthorizationCode(params, attempt),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: attempt.redirectUri,
        code_verifier: attempt.codeVerifier,
      });

      return {
        subject: readIdToken(reply.id_token, {
          issuers: ISSUERS,
          audience: clientId,
          nonce: attempt.nonce,
          now,
        }),
      };
    },
  };
}
