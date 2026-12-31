import type { Ctx } from '../context';
import { randomToken, sha256Base64Url } from '../encoding';
import { isSameBrowser, redirect, rememberBrowser } from './browser';
import { SIGN_IN_LIFETIME_MS, signInTickets, type TicketPayloads } from './tickets';

type Question = 'consent' | 'deletion';

export async function askInBrowser<Q extends Question>(
  ctx: Ctx,
  question: Q,
  path: string,
  about: Omit<TicketPayloads[Q], 'cookieHash'>
): Promise<Response> {
  const secret = randomToken();
  const ticket = await signInTickets(ctx).issue(
    question,
    { ...about, cookieHash: await sha256Base64Url(secret) } as TicketPayloads[Q],
    SIGN_IN_LIFETIME_MS
  );

  return redirect(
    `${ctx.env.PUBLIC_ORIGIN}${path}?${new URLSearchParams({ ticket })}`,
    rememberBrowser(secret, SIGN_IN_LIFETIME_MS)
  );
}

export async function pendingQuestion<Q extends Question>(
  ctx: Ctx,
  request: Request,
  question: Q,
  ticket: string
): Promise<TicketPayloads[Q] | null> {
  const pending = await signInTickets(ctx).peek(question, ticket);
  return pending && (await isSameBrowser(request, pending.cookieHash)) ? pending : null;
}

export const browserLanguage = (request: Request): string =>
  (request.headers.get('accept-language') ?? '').split(/[,;]/)[0]!.trim();
