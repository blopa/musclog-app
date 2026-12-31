import { type AccountRow, Accounts } from '../accounts';
import { ASSISTANT_SCOPES, Assistants, chosenScopes } from '../assistants/assistants';
import { ConnectRequestError } from '../assistants/gateway';
import { assistantName, nameOfCallback } from '../assistants/knownAssistants';
import type { Ctx } from '../context';
import { forgetBrowser, redirect } from './browser';
import { askInBrowser, browserLanguage, pendingQuestion } from './browserTickets';
import type { Notice } from './pageCopy';
import { consentPage, noticePage } from './pages';
import {
  type AssistantRequest,
  openSignIn,
  type PendingConsent,
  type PendingSignIn,
  signInTickets,
} from './tickets';

const CONSENT_PATH = '/authorize/consent';

const NOTICE_FOR: Record<string, Notice> = {
  not_found: 'cloudOff',
  subscription_required: 'subscriptionEnded',
  link_expired: 'expired',
};

const gatewayOf = (ctx: Ctx) => ctx.deps.assistantGateway(ctx);

export async function startConnecting(ctx: Ctx, request: Request): Promise<Response> {
  const language = browserLanguage(request);

  try {
    const connecting = await gatewayOf(ctx).readRequest(request);
    const name = assistantName(connecting);

    if (!name) {
      return noticePage(language, 'unknownAssistant');
    }

    return redirect(
      await openSignIn(ctx, {
        purpose: { type: 'assistant', request: connecting.request, name },
        language,
      }),
      forgetBrowser()
    );
  } catch (error) {
    if (!(error instanceof ConnectRequestError)) {
      throw error;
    }

    return error.redirectTo && nameOfCallback(error.redirectTo)
      ? redirect(error.redirectTo, forgetBrowser())
      : noticePage(language, 'unknownAssistant');
  }
}

export function refuseConnection(
  ctx: Ctx,
  { language }: PendingSignIn,
  { request }: AssistantRequest,
  reason: string
): Response | Promise<Response> {
  return reason === 'cancelled'
    ? redirect(gatewayOf(ctx).decline(request), forgetBrowser())
    : noticePage(language, NOTICE_FOR[reason] ?? 'unavailable');
}

export async function askConsent(
  ctx: Ctx,
  account: AccountRow,
  { request, name }: AssistantRequest,
  language: string
): Promise<Response> {
  await new Accounts(ctx).requireEntitled(account);

  return askInBrowser(ctx, 'consent', CONSENT_PATH, {
    request,
    name,
    language,
    accountId: account.id,
  });
}

function offeredScopes({ request }: PendingConsent) {
  const asked = chosenScopes(request.scope);
  return asked.length > 0 ? asked : ASSISTANT_SCOPES;
}

const consentFor = (ticket: string, pending: PendingConsent, hasChosenNothing: boolean) =>
  consentPage(pending.language, {
    ticket,
    assistant: pending.name,
    redirectUri: pending.request.redirectUri,
    scopes: offeredScopes(pending),
    hasChosenNothing,
  });

export async function showConsent(ctx: Ctx, request: Request, url: URL): Promise<Response> {
  const ticket = url.searchParams.get('ticket') ?? '';
  const pending = await pendingQuestion(ctx, request, 'consent', ticket);

  return pending
    ? consentFor(ticket, pending, false)
    : noticePage(browserLanguage(request), 'expired');
}

export async function answerConsent(
  ctx: Ctx,
  request: Request,
  form: URLSearchParams
): Promise<Response> {
  const ticket = form.get('ticket') ?? '';
  const pending = await pendingQuestion(ctx, request, 'consent', ticket);
  const isAccepted = form.get('answer') === 'connect';

  if (!pending) {
    return noticePage(browserLanguage(request), 'expired');
  }

  const offered = offeredScopes(pending);
  const scopes = chosenScopes(form.getAll('scope')).filter((scope) => offered.includes(scope));

  if (isAccepted && scopes.length === 0) {
    return consentFor(ticket, pending, true);
  }

  if (!(await signInTickets(ctx).take('consent', ticket))) {
    return noticePage(pending.language, 'expired');
  }

  if (!isAccepted) {
    return redirect(gatewayOf(ctx).decline(pending.request), forgetBrowser());
  }

  const { accountId } = pending;
  const assistantId = await new Assistants(ctx.env.DB, ctx.deps.now).connect(
    accountId,
    pending.name,
    scopes
  );
  await new Accounts(ctx).noteAccess(accountId, '');

  return redirect(
    await gatewayOf(ctx).approve(pending.request, { accountId, assistantId, scopes }),
    forgetBrowser()
  );
}
