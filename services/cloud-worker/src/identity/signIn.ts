import { LINK_REDIRECT, type StartLinkRequest } from '../../../../utils/cloud/apiContract';
import { Accounts, type SignedInAs } from '../accounts';
import type { Ctx } from '../context';
import { randomToken, sha256Base64Url } from '../encoding';
import { ApiError } from '../http';
import { logUnexpected } from '../log';
import { forgetBrowser, isSameBrowser, redirect, rememberBrowser } from './browser';
import { askConsent, refuseConnection } from './consent';
import { askDeletion, refuseDeletion } from './deletion';
import { noticePage, returnPage, signInPage } from './pages';
import { SignInError, type SignInProvider } from './provider';
import { issueCode } from './signInCode';
import { openSignIn, type PendingSignIn, SIGN_IN_LIFETIME_MS, signInTickets } from './tickets';

const CALLBACK_PATH = '/sign-in/callback/';

export async function beginLink(
  ctx: Ctx,
  ironToken: string,
  { code_challenge, phone_label, consent_version, language }: StartLinkRequest
): Promise<string> {
  const answer = await ctx.deps.iron.verifySession(ironToken);

  if (answer.status !== 'active') {
    throw new ApiError(
      answer.status === 'lapsed' ? 'subscription_required' : 'entitlement_unavailable'
    );
  }

  const { lineageKey, validUntil } = answer;

  if (!(await new Accounts(ctx).hasRoomFor(lineageKey))) {
    throw new ApiError('cloud_full');
  }

  return openSignIn(ctx, {
    purpose: {
      type: 'link',
      lineageKey,
      validUntil,
      codeChallenge: code_challenge,
      phoneLabel: phone_label,
      consentVersion: consent_version,
    },
    language,
  });
}

export const beginAddingSignIn = (ctx: Ctx, accountId: string, language: string) =>
  openSignIn(ctx, { purpose: { type: 'add', accountId }, language });

export async function showSignIn(ctx: Ctx, url: URL): Promise<Response> {
  const ticket = url.searchParams.get('ticket') ?? '';
  const pending = await signInTickets(ctx).peek('sign-in', ticket);

  return pending
    ? signInPage(pending.language, {
        providers: ctx.deps.providers,
        ticket,
        purpose: pending.purpose,
      })
    : noticePage(url.searchParams.get('lang'), 'expired');
}

const callbackUrl = (ctx: Ctx, provider: SignInProvider) =>
  `${ctx.env.PUBLIC_ORIGIN}${CALLBACK_PATH}${provider.id}`;

export async function goToProvider(ctx: Ctx, url: URL, providerId: string): Promise<Response> {
  const provider = ctx.deps.providers.find(({ id }) => id === providerId);
  const tickets = signInTickets(ctx);
  const signInId = url.searchParams.get('ticket') ?? '';

  if (!provider || !(await tickets.peek('sign-in', signInId))) {
    return noticePage(url.searchParams.get('lang'), 'expired');
  }

  const nonce = randomToken();
  const codeVerifier = randomToken();
  const cookie = randomToken();
  const state = await tickets.issue(
    'attempt',
    {
      signInId,
      provider: provider.id,
      nonce,
      codeVerifier,
      cookieHash: await sha256Base64Url(cookie),
    },
    SIGN_IN_LIFETIME_MS
  );

  return redirect(
    await provider.authorizationUrl({
      state,
      nonce,
      codeVerifier,
      redirectUri: callbackUrl(ctx, provider),
    }),
    rememberBrowser(cookie, SIGN_IN_LIFETIME_MS)
  );
}

async function backToApp(
  language: string,
  result: Record<string, string>,
  phone?: string
): Promise<Response> {
  const href = `${LINK_REDIRECT}#${new URLSearchParams(result)}`;
  const page = await returnPage(language, href, phone);
  page.headers.set('set-cookie', forgetBrowser());

  return page;
}

async function complete(
  ctx: Ctx,
  { purpose, language }: PendingSignIn,
  signedIn: SignedInAs
): Promise<Response> {
  if (purpose.type === 'add' && !purpose.isConfirmed) {
    const owner = await new Accounts(ctx).findBySignIn(signedIn);

    if (owner?.id !== purpose.accountId) {
      throw new ApiError('wrong_sign_in');
    }

    return redirect(
      await openSignIn(ctx, { purpose: { ...purpose, isConfirmed: true }, language }),
      forgetBrowser()
    );
  }

  if (purpose.type === 'link' || purpose.type === 'add') {
    const code = await issueCode(ctx, purpose, signedIn);
    return backToApp(language, { code }, purpose.type === 'link' ? purpose.phoneLabel : undefined);
  }

  const account = await new Accounts(ctx).findBySignIn(signedIn);

  if (!account) {
    throw new ApiError('not_found');
  }

  return purpose.type === 'delete'
    ? askDeletion(ctx, account, language)
    : askConsent(ctx, account, purpose, language);
}

function refuse(ctx: Ctx, pending: PendingSignIn, error: string): Response | Promise<Response> {
  const { purpose, language } = pending;

  switch (purpose.type) {
    case 'assistant':
      return refuseConnection(ctx, pending, purpose, error);
    case 'delete':
      return refuseDeletion(language, error);
    case 'link':
    case 'add':
      return backToApp(language, { error });
  }
}

function reasonFor(ctx: Ctx, error: unknown): string {
  if (error instanceof SignInError) {
    return error.reason;
  }

  if (error instanceof ApiError) {
    return error.code;
  }

  logUnexpected(ctx.deps.log, 'sign-in/callback', error);
  return 'unavailable';
}

export async function finishAtProvider(
  ctx: Ctx,
  request: Request,
  url: URL,
  providerId: string
): Promise<Response> {
  const tickets = signInTickets(ctx);
  const state = url.searchParams.get('state') ?? '';
  const attempt = await tickets.take('attempt', state);
  const provider = ctx.deps.providers.find(({ id }) => id === providerId);

  if (
    !attempt ||
    !provider ||
    attempt.provider !== provider.id ||
    !(await isSameBrowser(request, attempt.cookieHash))
  ) {
    return noticePage(null, 'expired');
  }

  const { nonce, codeVerifier, signInId } = attempt;
  const pending = await tickets.peek('sign-in', signInId);

  if (!pending) {
    return noticePage(null, 'expired');
  }

  try {
    const identity = await provider.verifyCallback(url.searchParams, {
      state,
      nonce,
      codeVerifier,
      redirectUri: callbackUrl(ctx, provider),
    });

    if (!(await tickets.take('sign-in', signInId))) {
      throw new ApiError('link_expired');
    }

    return await complete(ctx, pending, { provider: provider.id, identity });
  } catch (error) {
    return refuse(ctx, pending, reasonFor(ctx, error));
  }
}
