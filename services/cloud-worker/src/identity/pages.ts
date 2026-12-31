import type { AssistantScope } from '../assistants/assistants';
import { type Notice, PAGE_COPY, pageLanguage } from './pageCopy';
import type { SignInProvider } from './provider';
import type { SignInPurpose } from './tickets';

const STYLE = `
:root{color-scheme:light dark;--page:#f4f6f5;--card:#fff;--ink:#14201b;--soft:#4c5a54;--line:#d5dcd8;--go:#0b6e4f;--on-go:#fff;--stop:#b3261e;--on-stop:#fff}
@media (prefers-color-scheme:dark){:root{--page:#0d1411;--card:#16201b;--ink:#eef4f1;--soft:#a9b8b1;--line:#2b3832;--go:#5fd6a6;--on-go:#08130e;--stop:#f2b8b5;--on-stop:#601410}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--page);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{width:100%;max-width:420px;padding:28px 24px;background:var(--card);border:1px solid var(--line);border-radius:12px}
h1{margin:0 0 8px;font-size:24px;line-height:1.25}
p{margin:0 0 20px;color:var(--soft)}
a.go,button{display:block;width:100%;margin-top:12px;padding:14px 16px;border:1px solid var(--go);border-radius:8px;background:var(--go);color:var(--on-go);font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
a.quiet,button.quiet{background:transparent;color:var(--ink);border-color:var(--line)}
button.danger{background:var(--stop);color:var(--on-stop);border-color:var(--stop)}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--go);outline-offset:2px}
fieldset{margin:0;padding:0;border:0}
label{display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--line);cursor:pointer}
label:last-of-type{border-bottom:1px solid var(--line)}
input[type=checkbox]{flex:none;width:22px;height:22px;margin:1px 0 0;accent-color:var(--go)}
input[type=password]{width:100%;padding:12px;border:1px solid var(--line);border-radius:8px;background:var(--page);color:var(--ink);font:inherit}
label div{font-weight:600}
label span{display:block;color:var(--soft);font-size:14px;font-weight:400}
.note{margin:16px 0 0;padding:12px;border:1px solid var(--line);border-radius:8px;color:var(--ink);font-size:14px}
.problem{border-color:var(--stop)}
small{display:block;margin-top:20px;color:var(--soft);font-size:14px}
small a{color:inherit}
`;

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export async function htmlPage(
  language: string,
  title: string,
  body: string,
  { status = 200, submitsTo = [] }: { status?: number; submitsTo?: string[] } = {}
): Promise<Response> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(STYLE));
  const styleHash = btoa(String.fromCharCode(...new Uint8Array(digest)));

  return new Response(
    `<!doctype html><html lang="${escapeHtml(language)}"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">` +
      `<title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`,
    {
      status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'content-security-policy': `default-src 'none'; style-src 'sha256-${styleHash}'; form-action ${["'self'", ...submitsTo].join(' ')}; frame-ancestors 'none'; base-uri 'none'`,
        'referrer-policy': 'no-referrer',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
      },
    }
  );
}

const paragraph = (text: string, attributes = '') => `<p${attributes}>${escapeHtml(text)}</p>`;
const heading = (text: string) => `<h1>${escapeHtml(text)}</h1>`;

export function signInPage(
  requestedLanguage: string,
  {
    providers,
    ticket,
    purpose,
  }: { providers: readonly SignInProvider[]; ticket: string; purpose: SignInPurpose }
): Promise<Response> {
  const language = pageLanguage(requestedLanguage);
  const copy = PAGE_COPY[language];
  const links = providers.map(({ id, label, isUnlisted }) => {
    const query = new URLSearchParams({ ticket, lang: language });
    const name = isUnlisted ? label : copy.continueWith.replace('{provider}', label);
    const look = isUnlisted ? 'go quiet' : 'go';
    return `<a class="${look}" href="/sign-in/${id}?${escapeHtml(query.toString())}">${escapeHtml(name)}</a>`;
  });

  const title = purpose.type === 'delete' ? copy.deleteTitle : copy.signInTitle;

  return htmlPage(
    language,
    title,
    [
      heading(title),
      ...(purpose.type === 'assistant'
        ? [paragraph(copy.signInForAssistant.replace('{assistant}', purpose.name))]
        : []),
      ...(purpose.type === 'delete' ? [paragraph(copy.signInToDelete)] : []),
      ...(purpose.type === 'add'
        ? [paragraph(purpose.isConfirmed ? copy.addSignInNow : copy.confirmSignInFirst)]
        : []),
      paragraph(copy.signInBody),
      ...links,
    ].join('')
  );
}

export interface ConsentQuestion {
  ticket: string;
  assistant: string;
  redirectUri: string;
  scopes: readonly AssistantScope[];
  hasChosenNothing: boolean;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export function consentPage(
  requestedLanguage: string,
  { ticket, assistant, redirectUri, scopes, hasChosenNothing }: ConsentQuestion
): Promise<Response> {
  const language = pageLanguage(requestedLanguage);
  const copy = PAGE_COPY[language];
  const { hostname, origin } = new URL(redirectUri);
  const about = (text: string) =>
    text.replace('{assistant}', assistant).replace('{host}', hostname);
  const choices = scopes.map((scope) => {
    const { name, detail } = copy.scopes[scope];
    return (
      `<label><input type="checkbox" name="scope" value="${scope}">` +
      `<div>${escapeHtml(name)}<span>${escapeHtml(detail)}</span></div></label>`
    );
  });
  const title = about(copy.connectTitle);

  return htmlPage(
    language,
    title,
    [
      heading(title),
      paragraph(about(copy.connectBody)),
      '<form method="post" action="/authorize/consent">',
      `<input type="hidden" name="ticket" value="${escapeHtml(ticket)}">`,
      `<fieldset aria-label="${escapeHtml(title)}">${choices.join('')}</fieldset>`,
      ...(hasChosenNothing
        ? [paragraph(copy.chooseOne, ' class="note problem" role="alert"')]
        : []),
      ...(LOOPBACK.has(hostname) ? [paragraph(copy.onThisComputer, ' class="note"')] : []),
      `<button name="answer" value="connect">${escapeHtml(copy.connect)}</button>`,
      `<button class="quiet" name="answer" value="cancel">${escapeHtml(copy.cancel)}</button>`,
      `</form><small>${escapeHtml(about(copy.afterwards))}</small>`,
    ].join(''),
    { submitsTo: [origin] }
  );
}

export async function returnPage(
  requestedLanguage: string,
  href: string,
  phone?: string
): Promise<Response> {
  const language = pageLanguage(requestedLanguage);
  const copy = PAGE_COPY[language];
  const title = phone ? copy.connectPhoneTitle.replace('{phone}', phone) : copy.returnTitle;
  const button = phone ? copy.connectPhoneButton : copy.returnButton;

  return htmlPage(
    language,
    title,
    [
      heading(title),
      paragraph(phone ? copy.connectPhoneBody : copy.returnBody),
      `<a class="go" href="${escapeHtml(href)}">${escapeHtml(button)}</a>`,
    ].join('')
  );
}

export function deletionPage(requestedLanguage: string, ticket: string): Promise<Response> {
  const language = pageLanguage(requestedLanguage);
  const copy = PAGE_COPY[language];

  return htmlPage(
    language,
    copy.deleteTitle,
    [
      heading(copy.deleteTitle),
      paragraph(copy.deleteBody),
      '<form method="post" action="/delete-account/confirm">',
      `<input type="hidden" name="ticket" value="${escapeHtml(ticket)}">`,
      `<button class="danger" name="answer" value="delete">${escapeHtml(copy.deleteConfirm)}</button>`,
      `<button class="quiet" name="answer" value="cancel">${escapeHtml(copy.cancel)}</button>`,
      '</form>',
    ].join('')
  );
}

const NOTICE_STATUS: Record<Notice, number> = {
  expired: 410,
  unknownAssistant: 403,
  cloudOff: 404,
  subscriptionEnded: 403,
  unavailable: 503,
  nothingToDelete: 404,
  nothingDeleted: 200,
  accountDeleted: 200,
};

export function noticePage(requestedLanguage: string | null, notice: Notice): Promise<Response> {
  const language = pageLanguage(requestedLanguage);
  const { title, body } = PAGE_COPY[language].notices[notice];

  return htmlPage(language, title, heading(title) + paragraph(body), {
    status: NOTICE_STATUS[notice],
  });
}
