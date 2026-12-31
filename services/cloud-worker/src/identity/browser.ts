import { sha256Base64Url } from '../encoding';

const COOKIE = '__Host-musclog-sign-in';

export const rememberBrowser = (secret: string, lifetimeMs: number): string =>
  `${COOKIE}=${secret}; Path=/; Max-Age=${lifetimeMs / 1000}; HttpOnly; Secure; SameSite=Lax`;

export const forgetBrowser = (): string => rememberBrowser('', 0);

export function redirect(location: string, cookie: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      location,
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'set-cookie': cookie,
    },
  });
}

export async function isSameBrowser(request: Request, cookieHash: string): Promise<boolean> {
  const pair = (request.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((part) => part.startsWith(`${COOKIE}=`));

  return cookieHash === (await sha256Base64Url(pair?.slice(COOKIE.length + 1) ?? ''));
}
