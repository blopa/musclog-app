import type { AuthRequest } from '@cloudflare/workers-oauth-provider';

import type { IronProof } from '../accounts';
import type { Ctx } from '../context';
import { Tickets } from '../tickets';

const MINUTE_MS = 60_000;

export const SIGN_IN_LIFETIME_MS = 15 * MINUTE_MS;
export const CODE_LIFETIME_MS = 5 * MINUTE_MS;

export interface LinkRequest {
  codeChallenge: string;
  phoneLabel: string;
  consentVersion: number;
}

export interface AssistantRequest {
  request: AuthRequest;
  name: string;
}

export type PhonePurpose =
  | ({ type: 'link' } & IronProof & LinkRequest)
  | { type: 'add'; accountId: string; isConfirmed?: boolean };

export type SignInPurpose =
  PhonePurpose | ({ type: 'assistant' } & AssistantRequest) | { type: 'delete' };

export interface PendingSignIn {
  purpose: SignInPurpose;
  language: string;
}

export interface SignInAttemptState {
  signInId: string;
  provider: string;
  nonce: string;
  codeVerifier: string;
  cookieHash: string;
}

export interface SignInCode {
  purpose: PhonePurpose;
  sealedSignIn: string;
}

export interface AccountQuestion {
  accountId: string;
  language: string;
  cookieHash: string;
}

export type PendingConsent = AssistantRequest & AccountQuestion;

export interface TicketPayloads {
  'sign-in': PendingSignIn;
  attempt: SignInAttemptState;
  code: SignInCode;
  consent: PendingConsent;
  deletion: AccountQuestion;
}

export const signInTickets = ({ env, deps }: Ctx) => new Tickets<TicketPayloads>(env.DB, deps.now);

export async function openSignIn(ctx: Ctx, pending: PendingSignIn): Promise<string> {
  const ticket = await signInTickets(ctx).issue('sign-in', pending, SIGN_IN_LIFETIME_MS);
  return `${ctx.env.PUBLIC_ORIGIN}/sign-in?${new URLSearchParams({ ticket })}`;
}
