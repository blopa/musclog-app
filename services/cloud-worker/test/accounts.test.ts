import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

import type { CloudAccount, PushedDocument } from '../../../utils/cloud/apiContract';
import {
  type Cloud,
  DAY_MS,
  HOUR_MS,
  type Json,
  type LinkedPhone,
  newCloud,
  rowsIn,
} from './fakes/app';

const MINUTE_MS = 60_000;

const note: PushedDocument = {
  kind: 'diary_day',
  key: '2026-01-15',
  rows: { nutrition_logs: [{ id: 'eggs', updated_at: 1 }] },
};

const account = async (phone: LinkedPhone) =>
  (await (await phone.request('GET', '/v1/account')).json()) as CloudAccount;

const errorOf = async (response: Response) => ((await response.json()) as Json).error;

const tableSizes = async () =>
  Object.fromEntries(
    await Promise.all(
      ['accounts', 'identities', 'phones', 'documents'].map(
        async (table) => [table, (await rowsIn(table)).length] as const
      )
    )
  );

const EMPTY = { accounts: 0, identities: 0, phones: 0, documents: 0 };

async function threePhones(cloud: Cloud) {
  const phones: LinkedPhone[] = [];

  for (const label of ['First', 'Second', 'Third']) {
    phones.push(await cloud.linkPhone('ana', { label }));
    cloud.advance(MINUTE_MS);
  }

  return phones as [LinkedPhone, LinkedPhone, LinkedPhone];
}

describe('the phone limit', () => {
  it('refuses a fourth phone and lists the three', async () => {
    const cloud = newCloud();
    await threePhones(cloud);
    const { code, codeVerifier } = await cloud.linkCode('ana', { label: 'Fourth' });

    const response = await cloud.finishLink({ code, code_verifier: codeVerifier });
    const error = await errorOf(response);

    expect(response.status).toBe(409);
    expect(error.code).toBe('device_limit');
    expect(error.phones.map(({ label }: Json) => label)).toEqual(['First', 'Second', 'Third']);
  });

  it('replaces a chosen phone with the same code and stops its token', async () => {
    const cloud = newCloud();
    const [first] = await threePhones(cloud);
    const { code, codeVerifier } = await cloud.linkCode('ana', { label: 'Fourth' });
    await cloud.finishLink({ code, code_verifier: codeVerifier });

    const response = await cloud.finishLink({
      code,
      code_verifier: codeVerifier,
      replace_phone_id: first.id,
    });
    const linked = (await response.json()) as Json;

    expect(response.status).toBe(200);
    expect(linked.account.phones.map(({ label }: Json) => label)).toEqual([
      'Second',
      'Third',
      'Fourth',
    ]);
    expect((await first.request('GET', '/v1/account')).status).toBe(401);
  });

  it('hands health writing to another phone when its phone is removed', async () => {
    const cloud = newCloud();
    const [first, second] = await threePhones(cloud);

    await second.request('DELETE', `/v1/phones/${first.id}`);
    const { phones } = await account(second);

    expect(phones).toHaveLength(2);
    expect(phones.filter(({ writes_health }) => writes_health)).toHaveLength(1);
  });
});

describe('one account and another', () => {
  async function twoAccounts() {
    const cloud = newCloud();
    const ana = await cloud.linkPhone('ana');
    const ben = await cloud.linkPhone('ben', { label: 'Ben phone' });
    await ana.sync([note]);

    return { ana, ben };
  }

  it('does not remove the phone of another account', async () => {
    const { ana, ben } = await twoAccounts();

    await ben.request('DELETE', `/v1/phones/${ana.id}`);

    expect((await account(ana)).phones).toMatchObject([{ id: ana.id, writes_health: true }]);
    expect((await account(ben)).phones).toHaveLength(1);
  });

  it('never shows the data of another account', async () => {
    const { ben } = await twoAccounts();

    expect((await account(ben)).phones.map(({ label }) => label)).toEqual(['Ben phone']);
    expect((await ben.sync()).documents).toEqual([]);
  });

  it('keeps the data of one account when another is deleted', async () => {
    const { ana, ben } = await twoAccounts();

    await ben.request('DELETE', '/v1/account');

    expect((await ana.request('GET', '/v1/account')).status).toBe(200);
    expect(await tableSizes()).toEqual({ accounts: 1, identities: 1, phones: 1, documents: 1 });
  });
});

describe('the subscription check while syncing', () => {
  async function linked() {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana');

    return { cloud, phone };
  }

  async function lapsed() {
    const { cloud, phone } = await linked();
    cloud.iron.lapse('lineage-ana');
    cloud.advance(DAY_MS);
    const response = await phone.send({});

    return { cloud, phone, response };
  }

  it('does not ask Iron within 24 hours of the last check', async () => {
    const { cloud, phone } = await linked();
    cloud.advance(DAY_MS - 1);

    expect((await phone.send({})).status).toBe(200);
    expect(cloud.iron.calls.checkLineage).toBe(0);
  });

  it('asks Iron again after 24 hours', async () => {
    const { cloud, phone } = await linked();
    cloud.advance(DAY_MS);

    await phone.sync();
    cloud.advance(HOUR_MS);
    await phone.sync();

    expect(cloud.iron.calls.checkLineage).toBe(1);
  });

  it('refuses a lapsed subscription and leaves Iron alone for 10 minutes', async () => {
    const { cloud, phone, response } = await lapsed();
    expect(response.status).toBe(403);
    expect((await errorOf(response)).code).toBe('subscription_required');

    cloud.advance(10 * MINUTE_MS - 1);
    expect((await phone.send({})).status).toBe(403);
    expect(cloud.iron.calls.checkLineage).toBe(1);

    cloud.advance(1);
    expect((await phone.send({})).status).toBe(403);
    expect(cloud.iron.calls.checkLineage).toBe(2);
  });

  it('syncs again once a lapsed subscription is renewed', async () => {
    const { cloud, phone } = await lapsed();
    cloud.iron.subscribe('lineage-ana');
    cloud.advance(10 * MINUTE_MS);

    expect((await phone.send({})).status).toBe(200);
    expect((await account(phone)).subscription).toBe('active');
  });

  it('keeps syncing for two days past the end while Iron is down', async () => {
    const { cloud, phone } = await linked();
    cloud.iron.isDown = true;
    cloud.advance(32 * DAY_MS);

    expect((await phone.send({})).status).toBe(200);

    cloud.advance(1);
    const response = await phone.send({});
    expect(response.status).toBe(503);
    expect((await errorOf(response)).code).toBe('entitlement_unavailable');
  });

  it('still shows a lapsed account and when it will be deleted', async () => {
    const { cloud, phone } = await lapsed();

    expect(await account(phone)).toMatchObject({
      subscription: 'lapsed',
      deleted_on: cloud.now() + 30 * DAY_MS,
    });
  });

  it('lets a lapsed account remove a phone', async () => {
    const { phone } = await lapsed();

    const response = await phone.request('DELETE', `/v1/phones/${phone.id}`);

    expect(response.status).toBe(200);
    expect(await rowsIn('phones')).toEqual([]);
  });

  it('lets a lapsed account be deleted', async () => {
    const { phone } = await lapsed();

    const response = await phone.request('DELETE', '/v1/account');

    expect(response.status).toBe(200);
    expect(await tableSizes()).toEqual(EMPTY);
  });
});

describe('deleting an account', () => {
  async function withData() {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana', { provider: 'apple' });
    await phone.sync([note]);

    return { cloud, phone };
  }

  it('removes every row and revokes the Apple token', async () => {
    const { cloud, phone } = await withData();
    expect(await tableSizes()).toEqual({ accounts: 1, identities: 1, phones: 1, documents: 1 });

    const response = await phone.request('DELETE', '/v1/account');

    expect(response.status).toBe(200);
    expect(cloud.apple.revoked).toEqual(['refresh-ana']);
    expect(await tableSizes()).toEqual(EMPTY);
  });

  it('removes every row even when the token cannot be revoked', async () => {
    const { cloud, phone } = await withData();
    cloud.apple.revoke = async () => {
      throw new Error('Apple is down');
    };

    const response = await phone.request('DELETE', '/v1/account');

    expect(response.status).toBe(200);
    expect(cloud.logs).toContainEqual(expect.objectContaining({ code: 'sign_in_not_revoked' }));
    expect(await tableSizes()).toEqual(EMPTY);
  });
});

describe('a sign-in token that can no longer be read', () => {
  it('does not keep the account from being deleted', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('ana', { provider: 'apple' });
    await env.DB.exec("UPDATE identities SET revocation_token = x'00112233445566778899aabbccdd'");

    const response = await phone.request('DELETE', '/v1/account');

    expect(response.status).toBe(200);
    expect(cloud.apple.revoked).toEqual([]);
    expect(cloud.logs).toContainEqual(expect.objectContaining({ code: 'sign_in_not_revoked' }));
    expect(await tableSizes()).toEqual(EMPTY);
  });
});

describe('what a person agreed to', () => {
  const startWith = (cloud: Cloud, consentVersion: unknown) => {
    cloud.iron.subscribe('lineage-ana');

    return cloud.post('/v1/link', 'lineage-ana', {
      code_challenge: 'c'.repeat(43),
      phone_label: 'Pixel 10',
      language: 'en-US',
      consent_version: consentVersion,
    });
  };

  it('is kept with the phone it was agreed on', async () => {
    await newCloud().linkPhone('ana');

    expect(await rowsIn('phones')).toEqual([expect.objectContaining({ consent_version: 1 })]);
  });

  it.each([undefined, null, '1', 1.5])('is needed to start: refuses %s', async (version) => {
    const response = await startWith(newCloud(), version);

    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe('invalid_request');
  });
});

describe('requests that are refused', () => {
  it.each([
    ['an unknown token', 'GET', '/v1/account', 401, 'unauthorized'],
    ['an unknown path', 'GET', '/v1/nothing', 404, 'not_found'],
    ['a wrong method', 'PUT', '/v1/account', 405, 'method_not_allowed'],
  ])('refuses %s', async (_, method, path, status, code) => {
    const response = await newCloud().fetch(path, {
      method,
      headers: { authorization: 'Bearer unknown' },
    });

    expect(response.status).toBe(status);
    expect((await errorOf(response)).code).toBe(code);
  });
});
