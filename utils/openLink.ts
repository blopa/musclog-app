/**
 * Open links: a URL that carries a payload from outside the app (an assistant's reply, a message)
 * into it, e.g. `https://musclog.app/open#workout=<percent-encoded JSON>`.
 *
 * Pure on purpose (no React Native imports): the native intent handler, the `/open` bridge page
 * and the tests all read it. The payload travels in the URL FRAGMENT, which browsers never send
 * to a server, so a workout or a food log is not seen by the host or its logs.
 *
 * Two spellings reach the app, and they mean the same thing:
 * - `https://musclog.app/open` is claimed by the OS (Android App Links, iOS Universal Links);
 *   only that exact path is claimed (see `app.json` and `public/.well-known/`).
 * - `com.werules.logger://open` is what the bridge page's "Open in Musclog" button uses, because
 *   a tap is what lets a browser launch a custom scheme when the OS did not open the https link.
 */

export const OPEN_LINK_SCHEME = 'com.werules.logger';
export const OPEN_LINK_PATH = '/open';

export const OPEN_LINK_BASE_URL = 'https://musclog.app/open';

/**
 * The longest link an assistant is asked to write. Chat apps and messengers truncate or refuse far
 * longer URLs than this, so past it the assistant skips the link and the JSON block is the way back.
 */
export const OPEN_LINK_SUGGESTED_MAX_CHARS = 8000;

/**
 * How long the `/open` bridge page waits before it sends the visitor on to the app by itself. A
 * browser may refuse that automatic launch (it wants a tap), so the button stays on the page.
 */
export const OPEN_FORWARD_SECONDS = 5;

export const OPEN_LINK_KINDS = ['workout', 'food', 'share', 'meal-plan'] as const;
export type OpenLinkKind = (typeof OPEN_LINK_KINDS)[number];

export type OpenLink = { kind: OpenLinkKind; payload: string };

export const OPEN_LINK_ROUTES: Record<OpenLinkKind, string> = {
  workout: '/app/workout/workouts',
  food: '/app/nutrition/food',
  share: '/app/nutrition/food',
  'meal-plan': '/app/nutrition/food',
};

export const MAX_OPEN_LINK_PAYLOAD_CHARS = 64 * 1024;

const HTTPS_OPEN_URL = /^https:\/\/musclog\.app\/open\/?(?:\?[^#]*)?$/i;
const SCHEME_OPEN_URL = /^com\.werules\.logger:\/\/\/?open\/?(?:\?[^#]*)?$/i;

function isOpenLinkKind(value: string): value is OpenLinkKind {
  return (OPEN_LINK_KINDS as readonly string[]).includes(value);
}

/** An assistant can mangle an escape; a payload that does not decode is still handed on as typed. */
function decodePayload(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function parseOpenFragment(fragment: string): OpenLink | null {
  const text = fragment.startsWith('#') ? fragment.slice(1) : fragment;
  const separator = text.indexOf('=');
  if (separator < 0) {
    return null;
  }

  const kind = text.slice(0, separator).trim().toLowerCase();
  const raw = text.slice(separator + 1);
  if (!isOpenLinkKind(kind) || raw.length === 0 || raw.length > MAX_OPEN_LINK_PAYLOAD_CHARS) {
    return null;
  }

  const payload = decodePayload(raw).trim();
  return payload.length > 0 ? { kind, payload } : null;
}

export type OpenLinkParse = { matches: false } | { matches: true; link: OpenLink | null };

export function parseOpenLink(url: string): OpenLinkParse {
  const hashIndex = url.indexOf('#');
  const head = hashIndex < 0 ? url : url.slice(0, hashIndex);
  if (!HTTPS_OPEN_URL.test(head) && !SCHEME_OPEN_URL.test(head)) {
    return { matches: false };
  }

  return { matches: true, link: hashIndex < 0 ? null : parseOpenFragment(url.slice(hashIndex)) };
}

/**
 * Percent-encodes everything except the RFC 3986 unreserved characters (`A-Z a-z 0-9 - _ . ~`).
 * Plain `encodeURIComponent` also leaves `! ' ( ) *` alone, and an unescaped `)` ends a markdown
 * link early (`Bench press (barbell)`), so those are escaped too. This is the rule the assistant is
 * told to follow (Python's `urllib.parse.quote(text, safe='')` produces the same string).
 */
export function encodeOpenPayload(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

export function buildOpenHttpsUrl(link: OpenLink): string {
  return `${OPEN_LINK_BASE_URL}#${link.kind}=${encodeOpenPayload(link.payload)}`;
}

export const OPEN_WEB_APP_PATH = '/app/open';

export function buildOpenWebAppPath(link: OpenLink): string {
  return `${OPEN_WEB_APP_PATH}#${link.kind}=${encodeOpenPayload(link.payload)}`;
}

export function buildOpenSchemeUrl(link: OpenLink): string {
  return `${OPEN_LINK_SCHEME}://open#${link.kind}=${encodeOpenPayload(link.payload)}`;
}

const OPEN_URL_IN_TEXT =
  /(?:https:\/\/musclog\.app\/open|com\.werules\.logger:\/\/\/?open)[^\s)\]>"<]*/gi;

export function findOpenLinkInText(text: string): OpenLink | null {
  for (const match of text.matchAll(OPEN_URL_IN_TEXT)) {
    const parsed = parseOpenLink(match[0]);
    if (parsed.matches && parsed.link) {
      return parsed.link;
    }
  }

  return null;
}
