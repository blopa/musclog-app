import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

import { Accounts } from '../src/accounts';
import { Assistants } from '../src/assistants/assistants';
import { SignInError } from '../src/identity/provider';
import { Phones } from '../src/phones';
import { type Cloud, fakeProvider, newCloud, rowsIn } from './fakes/app';
import { postForm } from './fakes/assistants';
import { diary, diaryLog, TODAY } from './fakes/rows';

const MINUTE_MS = 60_000;

const locationOf = (response: Response) => response.headers.get('location') ?? '';
const cookieOf = (response: Response) =>
  (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';

async function cloudOf(...people: string[]): Promise<Cloud> {
  const cloud = newCloud();

  for (const person of people) {
    await cloud.linkPhone(person, { provider: 'apple' });
  }

  return cloud;
}

const start = (cloud: Cloud, language = 'en') =>
  cloud.fetch('/delete-account', { headers: { 'accept-language': language } });

async function signIn(cloud: Cloud, person: string, provider = 'apple', language = 'en') {
  const opened = await start(cloud, language);
  const { callback, cookie } = await cloud.openProvider(locationOf(opened), provider, person);

  return cloud.fetch(callback.toString(), { headers: { cookie } });
}

async function question(cloud: Cloud, person: string) {
  const signedIn = await signIn(cloud, person);
  const page = locationOf(signedIn);

  return {
    page,
    ticket: new URL(page).searchParams.get('ticket') ?? '',
    cookie: cookieOf(signedIn),
  };
}

const answer = (
  cloud: Cloud,
  { ticket, cookie }: { ticket: string; cookie: string },
  choice: string
) =>
  postForm(
    cloud,
    '/delete-account/confirm',
    [
      ['ticket', ticket],
      ['answer', choice],
    ],
    { cookie }
  );

describe('deleting an account on the web', () => {
  it('says what the sign-in is for, in the language of the browser', async () => {
    const cloud = newCloud();

    const page = await cloud.fetch(locationOf(await start(cloud, 'nl-NL,nl;q=0.9')));

    expect(await page.text()).toContain('Je Musclog Cloud-account verwijderen');
  });

  it('asks before it deletes anything', async () => {
    const cloud = await cloudOf('ana');

    const { page, cookie } = await question(cloud, 'ana');
    const shown = await cloud.fetch(page, { headers: { cookie } });

    expect(shown.status).toBe(200);
    expect(await shown.text()).toContain('It does not cancel Musclog Iron');
    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('deletes only the account that was signed in to', async () => {
    const cloud = await cloudOf('ana', 'bea');

    const done = await answer(cloud, await question(cloud, 'ana'), 'delete');

    expect(done.status).toBe(200);
    expect(await done.text()).toContain('Your account was deleted');
    expect(cloud.apple.revoked).toEqual(['refresh-ana']);
    expect(await rowsIn('accounts')).toHaveLength(1);
    expect(await rowsIn('phones')).toHaveLength(1);
    expect((await signIn(cloud, 'bea')).status).toBe(302);
  });

  it('deletes nothing when the person cancels, and the page cannot be answered again', async () => {
    const cloud = await cloudOf('ana');
    const asked = await question(cloud, 'ana');

    const cancelled = await answer(cloud, asked, 'cancel');
    const again = await answer(cloud, asked, 'delete');

    expect(await cancelled.text()).toContain('Nothing was deleted');
    expect(again.status).toBe(410);
    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('does not accept the answer from another browser', async () => {
    const cloud = await cloudOf('ana');
    const { ticket } = await question(cloud, 'ana');

    const refused = await answer(cloud, { ticket, cookie: '__Host-musclog-sign-in=x' }, 'delete');

    expect(refused.status).toBe(410);
    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('expires', async () => {
    const cloud = await cloudOf('ana');
    const asked = await question(cloud, 'ana');
    cloud.advance(16 * MINUTE_MS);

    expect((await answer(cloud, asked, 'delete')).status).toBe(410);
    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('works after the subscription ended', async () => {
    const cloud = await cloudOf('ana');
    cloud.iron.lapse('lineage-ana');
    cloud.advance(31 * 24 * 60 * MINUTE_MS);

    await answer(cloud, await question(cloud, 'ana'), 'delete');

    expect(await rowsIn('accounts')).toEqual([]);
  });

  it('says so when that sign-in has no account', async () => {
    const cloud = await cloudOf('ana');

    const none = await signIn(cloud, 'ana', 'google');

    expect(none.status).toBe(404);
    expect(await none.text()).toContain('nothing was deleted');
  });

  it('changes nothing when the person turns back at the provider', async () => {
    const cloud = await cloudOf('ana');
    cloud.providers = [
      {
        ...fakeProvider('apple'),
        verifyCallback: async () => {
          throw new SignInError('cancelled');
        },
      },
    ];

    const back = await signIn(cloud, 'ana');

    expect(await back.text()).toContain('Nothing was deleted');
    expect(await rowsIn('accounts')).toHaveLength(1);
  });
});

function beforeFirstDocumentWrite(run: () => Promise<void>): D1Database {
  let writing = false;
  let done = false;

  return new Proxy(env.DB, {
    get(target, property) {
      if (property === 'prepare') {
        return (sql: string) => {
          writing ||= sql.startsWith('INSERT INTO documents');
          return target.prepare(sql);
        };
      }

      if (property === 'batch') {
        return async (statements: D1PreparedStatement[]) => {
          if (writing && !done) {
            done = true;
            await run();
          }

          return target.batch(statements);
        };
      }

      const value = Reflect.get(target, property);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

const ACCOUNT_TABLES = ['accounts', 'documents', 'phones', 'identities', 'assistants'];

const rowsLeft = async () =>
  Object.fromEntries(
    await Promise.all(
      ACCOUNT_TABLES.map(async (table) => [table, (await rowsIn(table)).length] as const)
    )
  );

const NOTHING_LEFT = Object.fromEntries(ACCOUNT_TABLES.map((table) => [table, 0]));

describe('writing while an account is being deleted', () => {
  it('keeps nothing from a sync that was half way through', async () => {
    let remove = async (): Promise<void> => undefined;
    const cloud = newCloud({ DB: beforeFirstDocumentWrite(() => remove()) });
    const phone = await cloud.linkPhone('ana');
    remove = async () => {
      expect((await phone.request('DELETE', '/v1/account')).status).toBe(200);
    };

    await phone.send({ documents: [diary(TODAY, diaryLog('late'))] });

    expect(await rowsLeft()).toEqual(NOTHING_LEFT);
  });

  it('adds no phone, sign-in or assistant to an account that is gone', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana', { provider: 'apple' });
    const [account] = await rowsIn('accounts');
    const id = account!.id as string;
    await phone.request('DELETE', '/v1/account');

    await new Phones(env.DB, cloud.now).link(id, { label: 'Late phone', consentVersion: 1 });
    await new Accounts(cloud.ctx).addSignIn(id, {
      provider: 'google',
      identity: { subject: 'ana' },
    });
    await expect(new Assistants(env.DB, cloud.now).connect(id, 'Claude', ['food'])).rejects.toThrow(
      'not_found'
    );

    expect(await rowsLeft()).toEqual(NOTHING_LEFT);
  });
});
