export interface SignInAttempt {
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
}

export interface VerifiedIdentity {
  subject: string;
  revocationToken?: string;
}

export interface SignInProvider {
  readonly id: string;
  readonly label: string;
  readonly isUnlisted?: boolean;
  authorizationUrl(attempt: SignInAttempt): Promise<string>;
  verifyCallback(params: URLSearchParams, attempt: SignInAttempt): Promise<VerifiedIdentity>;
  revoke?(revocationToken: string): Promise<void>;
  form?(request: Request): Promise<Response>;
}

export type SignInFailure = 'cancelled' | 'rejected' | 'unavailable';

export class SignInError extends Error {
  constructor(readonly reason: SignInFailure) {
    super(reason);
  }
}
