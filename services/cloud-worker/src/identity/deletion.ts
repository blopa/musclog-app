import { type AccountRow, Accounts } from '../accounts';
import type { Ctx } from '../context';
import { forgetBrowser, redirect } from './browser';
import { askInBrowser, browserLanguage, pendingQuestion } from './browserTickets';
import type { Notice } from './pageCopy';
import { deletionPage, noticePage } from './pages';
import { openSignIn, signInTickets } from './tickets';

const CONFIRM_PATH = '/delete-account/confirm';

const NOTICE_FOR: Record<string, Notice> = {
  cancelled: 'nothingDeleted',
  not_found: 'nothingToDelete',
  link_expired: 'expired',
};

export async function startDeleting(ctx: Ctx, request: Request): Promise<Response> {
  const language = browserLanguage(request);
  return redirect(
    await openSignIn(ctx, { purpose: { type: 'delete' }, language }),
    forgetBrowser()
  );
}

export const askDeletion = (ctx: Ctx, account: AccountRow, language: string): Promise<Response> =>
  askInBrowser(ctx, 'deletion', CONFIRM_PATH, { accountId: account.id, language });

export const refuseDeletion = (language: string, reason: string): Promise<Response> =>
  noticePage(language, NOTICE_FOR[reason] ?? 'unavailable');

export async function showDeletion(ctx: Ctx, request: Request, url: URL): Promise<Response> {
  const ticket = url.searchParams.get('ticket') ?? '';
  const pending = await pendingQuestion(ctx, request, 'deletion', ticket);

  return pending
    ? deletionPage(pending.language, ticket)
    : noticePage(browserLanguage(request), 'expired');
}

export async function answerDeletion(
  ctx: Ctx,
  request: Request,
  form: URLSearchParams
): Promise<Response> {
  const ticket = form.get('ticket') ?? '';
  const pending = await pendingQuestion(ctx, request, 'deletion', ticket);

  if (!pending || !(await signInTickets(ctx).take('deletion', ticket))) {
    return noticePage(browserLanguage(request), 'expired');
  }

  if (form.get('answer') !== 'delete') {
    return noticePage(pending.language, 'nothingDeleted');
  }

  await new Accounts(ctx).delete(pending.accountId);
  return noticePage(pending.language, 'accountDeleted');
}
