import { describe, expect, it } from 'vitest';

import type { CloudAccount } from '../../../utils/cloud/apiContract';
import { SignInError } from '../src/identity/provider';
import { type Cloud, fakeProvider, type Json, newCloud, rowsIn } from './fakes/app';

const MINUTE_MS = 60_000;
const APP_LINK = 'com.werules.logger://cloud-link';

const accountCount = async () => (await rowsIn('accounts')).length;

async function startSignIn(cloud: Cloud, lineage = 'lineage-ana') {
  cloud.iron.subscribe(lineage);
  return cloud.startSignIn(lineage);
}

const errorCode = async (response: Response) => ((await response.json()) as Json).error.code;

describe('linking a phone', () => {
  it('gives a device token that reads the account', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana');

    const response = await phone.request('GET', '/v1/account');
    const account = (await response.json()) as CloudAccount;

    expect(response.status).toBe(200);
    expect(account).toMatchObject({
      sign_in_methods: ['google'],
      phones: [{ label: 'Pixel 10', is_this_phone: true, writes_health: true }],
      subscription: 'active',
      deleted_on: null,
    });
    expect(account.phones).toHaveLength(1);
  });

  it('works with a provider that was only added to the list', async () => {
    const cloud = newCloud();
    cloud.providers = [...cloud.providers, fakeProvider('password')];
    const { url } = await startSignIn(cloud);

    const page = await (await cloud.fetch(url)).text();
    const status = (await (await cloud.fetch('/v1/status')).json()) as Json;
    const phone = await cloud.linkPhone('ana', { provider: 'password' });

    expect(page).toContain('/sign-in/password?');
    expect(status.providers).toContainEqual({ id: 'password', label: 'password' });
    expect(phone.account.sign_in_methods).toEqual(['password']);
  });
});

describe('the sign-in page', () => {
  it('links every provider and cannot be cached or scripted', async () => {
    const cloud = newCloud();
    const { url } = await startSignIn(cloud);

    const response = await cloud.fetch(url);
    const page = await response.text();

    expect(response.status).toBe(200);
    expect(page).toContain('href="/sign-in/apple?');
    expect(page).toContain('href="/sign-in/google?');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-security-policy')).toMatch(
      /^default-src 'none'; style-src 'sha256-[^']+'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'$/
    );
  });

  it('says it has expired for an unknown ticket', async () => {
    const response = await newCloud().fetch('/sign-in?ticket=unknown');

    expect(response.status).toBe(410);
    expect(await response.text()).toContain('This page has expired');
  });

  it('keeps a ticket for 15 minutes', async () => {
    const cloud = newCloud();
    const { url } = await startSignIn(cloud);

    cloud.advance(15 * MINUTE_MS - 1);
    expect((await cloud.fetch(url)).status).toBe(200);

    cloud.advance(1);
    expect((await cloud.fetch(url)).status).toBe(410);
  });
});

describe('the provider callback', () => {
  async function opened() {
    const cloud = newCloud();
    const { url } = await startSignIn(cloud);
    return { cloud, url, ...(await cloud.openProvider(url, 'google', 'ana')) };
  }

  async function expectRefused(response: Response) {
    expect(response.status).toBe(410);
    expect(await accountCount()).toBe(0);
  }

  it('is refused without the cookie', async () => {
    const { cloud, callback } = await opened();

    await expectRefused(await cloud.fetch(callback.toString()));
  });

  it('is refused with the cookie of another browser', async () => {
    const { cloud, url, callback } = await opened();
    const other = await cloud.openProvider(url, 'google', 'ana');

    await expectRefused(
      await cloud.fetch(callback.toString(), { headers: { cookie: other.cookie } })
    );
  });

  it('is refused with an unknown state', async () => {
    const { cloud, callback, cookie } = await opened();
    callback.searchParams.set('state', 'unknown');

    await expectRefused(await cloud.fetch(callback.toString(), { headers: { cookie } }));
  });

  it('is refused for another provider than the one started', async () => {
    const { cloud, callback, cookie } = await opened();
    callback.pathname = '/sign-in/callback/apple';

    await expectRefused(await cloud.fetch(callback.toString(), { headers: { cookie } }));
  });

  it('is refused the second time', async () => {
    const { cloud, callback, cookie } = await opened();
    await cloud.fetch(callback.toString(), { headers: { cookie } });

    const again = await cloud.fetch(callback.toString(), { headers: { cookie } });

    expect(again.status).toBe(410);
    expect((await rowsIn('tickets')).filter(({ purpose }) => purpose === 'code')).toHaveLength(1);
  });

  it.each(['cancelled', 'rejected'] as const)(
    'goes back to the app when the provider says %s and keeps the ticket',
    async (reason) => {
      const cloud = newCloud();
      const { url } = await startSignIn(cloud);
      const verify = cloud.google.verifyCallback;
      cloud.google.verifyCallback = async () => {
        throw new SignInError(reason);
      };

      const back = await cloud.signIn(url, 'google', 'ana');
      expect(back.toString()).toBe(`${APP_LINK}?error=${reason}`);
      expect(await accountCount()).toBe(0);

      cloud.google.verifyCallback = verify;
      const retried = await cloud.signIn(url, 'google', 'ana');
      expect(retried.searchParams.get('code')).toBeTruthy();
    }
  );

  it('returns to the app after an unexpected provider error and logs nothing private', async () => {
    const { cloud, url, callback, cookie } = await opened();
    cloud.google.verifyCallback = async () => {
      throw new TypeError('broke for subject-ana');
    };

    const response = await cloud.fetch(callback.toString(), { headers: { cookie } });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`${APP_LINK}?error=unavailable`);
    expect(cloud.logs.at(-1)).toEqual({
      route: 'sign-in/callback',
      status: 500,
      code: 'TypeError',
      severity: 'high',
    });
    const logged = JSON.stringify(cloud.logs);
    expect(logged).not.toContain('subject-ana');
    expect(logged).not.toContain(callback.searchParams.get('state'));
    expect(logged).not.toContain(new URL(url).searchParams.get('ticket'));
    expect(logged).not.toContain(cookie.split('=')[1]);
  });
});

describe('finishing a link', () => {
  it('refuses a wrong verifier without using the code up', async () => {
    const cloud = newCloud();
    const { code, codeVerifier } = await cloud.linkCode('ana');

    const wrong = await cloud.finishLink({ code, code_verifier: 'x'.repeat(43) });
    expect(wrong.status).toBe(410);
    expect(await errorCode(wrong)).toBe('link_expired');

    expect((await cloud.finishLink({ code, code_verifier: codeVerifier })).status).toBe(200);
  });

  it('lets a code work once', async () => {
    const cloud = newCloud();
    const { code, codeVerifier } = await cloud.linkCode('ana');
    await cloud.finishLink({ code, code_verifier: codeVerifier });

    const again = await cloud.finishLink({ code, code_verifier: codeVerifier });

    expect(await errorCode(again)).toBe('link_expired');
    expect(await rowsIn('phones')).toHaveLength(1);
  });

  it('refuses a code after 5 minutes', async () => {
    const cloud = newCloud();
    const { code, codeVerifier } = await cloud.linkCode('ana');
    cloud.advance(5 * MINUTE_MS);

    const response = await cloud.finishLink({ code, code_verifier: codeVerifier });

    expect(await errorCode(response)).toBe('link_expired');
  });

  it.each([
    ['text that is not JSON', 'nonsense'],
    ['no code', JSON.stringify({ code_verifier: 'x'.repeat(43) })],
    ['a short verifier', JSON.stringify({ code: 'x'.repeat(43), code_verifier: 'short' })],
    [
      'a phone id that is not one',
      JSON.stringify({
        code: 'x'.repeat(43),
        code_verifier: 'x'.repeat(43),
        replace_phone_id: 'mine',
      }),
    ],
  ])('refuses %s', async (_, body) => {
    const response = await newCloud().fetch('/v1/link/finish', { method: 'POST', body });

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_request');
  });

  it('refuses a body over 4 KB', async () => {
    const response = await newCloud().finishLink({ code: 'x'.repeat(4096) });

    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('body_too_large');
  });
});

describe('starting a link', () => {
  it('needs a subscription', async () => {
    const cloud = newCloud();
    cloud.iron.lapse('lineage-ana');

    const { response } = await cloud.startLink('lineage-ana');

    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('subscription_required');
  });

  it('answers 503 while Iron cannot be asked', async () => {
    const cloud = newCloud();
    cloud.iron.isDown = true;

    const { response } = await cloud.startLink('lineage-ana');

    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('entitlement_unavailable');
  });

  it('refuses a new subscriber once the cloud is full', async () => {
    const cloud = newCloud({ MAX_ACCOUNTS: '1' });
    await cloud.linkPhone('ana');
    cloud.iron.subscribe('lineage-ben');

    const { response } = await cloud.startLink('lineage-ben');

    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('cloud_full');
  });

  it('lets a subscriber with an account link while the cloud is full', async () => {
    const cloud = newCloud({ MAX_ACCOUNTS: '1' });
    await cloud.linkPhone('ana');

    const second = await cloud.linkPhone('ana');

    expect(second.account.phones).toHaveLength(2);
  });
});

describe('accounts and identities', () => {
  it('refuses another identity while the subscription has an account', async () => {
    const cloud = newCloud();
    await cloud.linkPhone('ana', { lineage: 'lineage-shared' });
    const { code, codeVerifier } = await cloud.linkCode('someone-else', {
      lineage: 'lineage-shared',
      provider: 'apple',
    });

    const response = await cloud.finishLink({ code, code_verifier: codeVerifier });

    expect(response.status).toBe(409);
    expect(((await response.json()) as Json).error).toEqual({
      code: 'account_exists',
      provider: 'google',
    });
    expect(await accountCount()).toBe(1);
    expect(await rowsIn('identities')).toHaveLength(1);
  });

  it('moves an account to the new subscription of the same person', async () => {
    const cloud = newCloud();
    await cloud.linkPhone('ana', { lineage: 'lineage-old' });
    const [before] = await rowsIn('accounts');

    await cloud.linkPhone('ana', { lineage: 'lineage-new' });
    const after = await rowsIn('accounts');

    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: before?.id, iron_lineage: 'lineage-new' });
  });

  async function codeToAdd(cloud: Cloud, token: string, provider: string, person: string) {
    const response = await cloud.post('/v1/sign-in-methods', token, { language: 'en' });
    const { url } = (await response.json()) as { url: string };
    return (await cloud.signIn(url, provider, person)).searchParams.get('code');
  }

  const finishAdding = (cloud: Cloud, token: string, code: string | null) =>
    cloud.post('/v1/sign-in-methods/finish', token, { code });

  async function addSignIn(cloud: Cloud, token: string, provider: string, person: string) {
    const code = await codeToAdd(cloud, token, provider, person);
    const response = await finishAdding(cloud, token, code);
    return (await response.json()) as Json;
  }

  it('adds a second sign-in method that opens the same account', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana');

    const answer = await addSignIn(cloud, phone.token, 'apple', 'ana-at-apple');
    expect(answer).toEqual({ added: 'apple' });

    const second = await cloud.linkPhone('ana-at-apple', {
      lineage: 'lineage-ana',
      provider: 'apple',
    });
    expect([...second.account.sign_in_methods].sort()).toEqual(['apple', 'google']);
    expect(second.account.phones).toHaveLength(2);
    expect(await accountCount()).toBe(1);
  });

  it('refuses to add an identity that belongs to another account', async () => {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');
    await cloud.linkPhone('ben', { provider: 'apple' });

    const answer = await addSignIn(cloud, ana.token, 'apple', 'ben');

    expect(answer.error).toEqual({ code: 'account_exists', provider: 'apple' });
    expect(await rowsIn('identities')).toHaveLength(2);
  });

  it('refuses a second identity of a provider the account already has', async () => {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');

    const answer = await addSignIn(cloud, ana.token, 'google', 'ana-at-work');

    expect(answer.error).toEqual({ code: 'sign_in_method_exists', provider: 'google' });
    expect(await rowsIn('identities')).toHaveLength(1);
  });

  it('accepts the same identity again', async () => {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');

    const answer = await addSignIn(cloud, ana.token, 'google', 'ana');

    expect(answer).toEqual({ added: 'google' });
    expect(await rowsIn('identities')).toHaveLength(1);
  });

  it('lets a code add a sign-in once', async () => {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');
    const code = await codeToAdd(cloud, ana.token, 'apple', 'ana-at-apple');
    await finishAdding(cloud, ana.token, code);

    expect(await errorCode(await finishAdding(cloud, ana.token, code))).toBe('link_expired');
  });

  it.each([null, 'short', 7])('refuses the code %s', async (code) => {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');

    const response = await cloud.post('/v1/sign-in-methods/finish', ana.token, { code });

    expect(await errorCode(response)).toBe('invalid_request');
  });

  it('stores neither the subject a provider gave nor the device token', async () => {
    const cloud = newCloud();
    const subject = 'subject-7f3a9c@private.example';
    const phone = await cloud.linkPhone(subject, { lineage: 'lineage-1', provider: 'apple' });
    await cloud.linkCode(subject, { lineage: 'lineage-1', provider: 'apple' });
    const tables = await Promise.all(['accounts', 'identities', 'phones', 'tickets'].map(rowsIn));

    const stored = JSON.stringify(tables, (_, value: unknown) =>
      Array.isArray(value) && typeof value[0] === 'number'
        ? new TextDecoder().decode(new Uint8Array(value))
        : value
    );

    expect(tables.map((rows) => rows.length)).toEqual([1, 1, 1, 1]);
    expect(stored).not.toContain(subject);
    expect(stored).not.toContain('private.example');
    expect(stored).not.toContain(phone.token);
  });
});

describe('a sign-in page sent to somebody else', () => {
  async function pageToAddFrom() {
    const cloud = newCloud();
    const mallory = await cloud.linkPhone('mallory', { provider: 'apple' });
    const response = await cloud.post('/v1/sign-in-methods', mallory.token, { language: 'en' });
    const { url } = (await response.json()) as { url: string };

    return { cloud, mallory, url };
  }

  const accountOf = (phone: { id: string }) =>
    rowsIn('phones').then((phones) => phones.find(({ id }) => id === phone.id)?.account_id);

  it('never ties their sign-in to the account of the sender', async () => {
    const { cloud, mallory, url } = await pageToAddFrom();

    await cloud.signIn(url, 'google', 'ana');
    const ana = await cloud.linkPhone('ana');

    expect(await accountOf(ana)).not.toBe(await accountOf(mallory));
    expect(ana.account.phones).toHaveLength(1);
  });

  it('never moves their account to the subscription of the sender', async () => {
    const cloud = newCloud();
    await cloud.linkPhone('ana');
    const { url } = await startSignIn(cloud, 'lineage-mallory');

    await cloud.signIn(url, 'google', 'ana');

    expect(await rowsIn('accounts')).toMatchObject([{ iron_lineage: 'lineage-ana' }]);
  });

  it('refuses a code on a phone of another account', async () => {
    const { cloud, mallory, url } = await pageToAddFrom();
    const ana = await cloud.linkPhone('ana');
    const code = (await cloud.signIn(url, 'google', 'ben')).searchParams.get('code');

    const response = await cloud.post('/v1/sign-in-methods/finish', ana.token, { code });

    expect(await errorCode(response)).toBe('link_expired');
    expect(await rowsIn('identities')).toHaveLength(2);
    expect((await cloud.post('/v1/sign-in-methods/finish', mallory.token, { code })).status).toBe(
      200
    );
  });

  it('refuses a code that was made for something else', async () => {
    const { cloud, mallory, url } = await pageToAddFrom();
    const toAdd = (await cloud.signIn(url, 'google', 'ben')).searchParams.get('code');
    const { code: toLink, codeVerifier } = await cloud.linkCode('ana');

    const linking = await cloud.finishLink({ code: toAdd, code_verifier: codeVerifier });
    const adding = await cloud.post('/v1/sign-in-methods/finish', mallory.token, { code: toLink });

    expect(await errorCode(linking)).toBe('link_expired');
    expect(await errorCode(adding)).toBe('link_expired');
  });
});
