import { describe, expect, it } from 'vitest';

import type { CloudAccount } from '../../../utils/cloud/apiContract';
import { type Cloud, DAY_MS, type Json, type LinkedPhone, rowsIn } from './fakes/app';
import {
  CHATGPT,
  type ConnectedAssistant,
  connectAssistant,
  newCloudWithAssistants,
} from './fakes/assistants';

async function connected() {
  const cloud = newCloudWithAssistants();
  const phone = await cloud.linkPhone('ana');
  const assistant = await connectAssistant(cloud, 'ana');

  return { cloud, phone, assistant };
}

const accountSeenBy = async (phone: LinkedPhone) =>
  (await (await phone.request('GET', '/v1/account')).json()) as CloudAccount;

const refresh = ({ connecting, tokens }: ConnectedAssistant) =>
  connecting.token({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token });

const grantsOf = async (cloud: Cloud) =>
  (await cloud.env.OAUTH_KV.list({ prefix: 'grant:' })).keys.length;

describe('connected assistants', () => {
  it('are listed on the phone with what they may use', async () => {
    const { cloud, phone } = await connected();
    cloud.advance(1);
    await connectAssistant(cloud, 'ana', { app: CHATGPT, scopes: ['food'] });

    const { assistants } = await accountSeenBy(phone);

    expect(assistants.map(({ name, scopes }) => ({ name, scopes }))).toEqual([
      { name: 'Claude', scopes: ['food', 'body', 'workouts'] },
      { name: 'ChatGPT', scopes: ['food'] },
    ]);
  });

  it('are one entry however often the same one connects, with the last choice', async () => {
    const { cloud, phone, assistant } = await connected();

    const again = await connectAssistant(cloud, 'ana', { scopes: ['workouts'] });

    expect((await accountSeenBy(phone)).assistants).toEqual([
      expect.objectContaining({ name: 'Claude', scopes: ['workouts'] }),
    ]);
    expect(await assistant.toolNames()).toEqual(await again.toolNames());
    expect(await again.toolNames()).toEqual(['get_day', 'get_summary', 'get_workouts']);
  });

  it('do not gain anything through a token that was given less', async () => {
    const cloud = newCloudWithAssistants();
    await cloud.linkPhone('ana');
    const first = await connectAssistant(cloud, 'ana', { scopes: ['workouts'] });
    await connectAssistant(cloud, 'ana', { scopes: ['food', 'workouts'] });

    expect(await first.toolNames()).toEqual(['get_day', 'get_summary', 'get_workouts']);
  });

  it('can renew their access', async () => {
    const { assistant } = await connected();

    const renewed = (await (await refresh(assistant)).json()) as Json;
    const response = await assistant.post('tools/list', {}, renewed.access_token);

    expect(response.status).toBe(200);
  });
});

describe('disconnecting an assistant', () => {
  it('stops it at once and for good', async () => {
    const { cloud, phone, assistant } = await connected();
    const [listed] = (await accountSeenBy(phone)).assistants;

    const response = await phone.request('DELETE', `/v1/assistants/${listed?.id}`);

    expect(response.status).toBe(200);
    expect((await assistant.post('tools/list')).status).toBe(401);
    expect(((await (await refresh(assistant)).json()) as Json).error).toBe('invalid_grant');
    expect((await accountSeenBy(phone)).assistants).toEqual([]);
    expect(cloud.logs.filter(({ severity }) => severity === 'error')).toEqual([]);
  });

  it('leaves the other assistants connected', async () => {
    const { cloud, phone } = await connected();
    const chatGpt = await connectAssistant(cloud, 'ana', { app: CHATGPT });
    const claude = (await accountSeenBy(phone)).assistants.find(({ name }) => name === 'Claude');

    await phone.request('DELETE', `/v1/assistants/${claude?.id}`);

    expect((await chatGpt.post('tools/list')).status).toBe(200);
  });

  it('is not possible from another account', async () => {
    const { cloud, assistant } = await connected();
    const stranger = await cloud.linkPhone('ben');
    const [row] = await rowsIn('assistants');

    await stranger.request('DELETE', `/v1/assistants/${row?.id}`);

    expect((await assistant.post('tools/list')).status).toBe(200);
  });

  it('works even when the token store cannot be reached', async () => {
    const { cloud, phone, assistant } = await connected();
    const [row] = await rowsIn('assistants');
    const gatewayOf = cloud.assistantGateway;
    cloud.assistantGateway = (ctx) => ({
      ...gatewayOf(ctx),
      revoke: async () => {
        throw new Error('down');
      },
    });

    const response = await phone.request('DELETE', `/v1/assistants/${row?.id}`);

    expect(response.status).toBe(200);
    expect((await assistant.post('tools/list')).status).toBe(401);
    expect(cloud.logs).toContainEqual(expect.objectContaining({ code: 'grants_not_revoked' }));
  });
});

describe('deleting the account', () => {
  it('removes its assistants and everything they were given', async () => {
    const { cloud, phone, assistant } = await connected();
    const grants = await grantsOf(cloud);

    await phone.request('DELETE', '/v1/account');

    expect(await rowsIn('assistants')).toEqual([]);
    expect(await grantsOf(cloud)).toBe(grants - 1);
    expect((await assistant.post('tools/list')).status).toBe(401);
  });
});

describe('whether a phone should look for new entries often', () => {
  it('is false until an assistant is connected and after two weeks without one being used', async () => {
    const cloud = newCloudWithAssistants();
    const phone = await cloud.linkPhone('ana');
    const before = await phone.sync();
    const assistant = await connectAssistant(cloud, 'ana');
    const during = await phone.sync();
    cloud.advance(15 * DAY_MS);
    const afterwards = await phone.sync();
    await assistant.call('get_day');
    const usedAgain = await phone.sync();

    expect(
      [before, during, afterwards, usedAgain].map((reply) => reply.assistant_connected)
    ).toEqual([false, true, false, true]);
  });

  it('forgets an assistant that was not used for three months', async () => {
    const { cloud } = await connected();
    cloud.advance(89 * DAY_MS);
    await cloud.maintain();
    const kept = await rowsIn('assistants');
    cloud.advance(3 * DAY_MS);
    await cloud.maintain();

    expect(kept).toHaveLength(1);
    expect(await rowsIn('assistants')).toEqual([]);
  });
});

describe('when an assistant may not go on', () => {
  it('explains that the subscription has ended', async () => {
    const { cloud, assistant } = await connected();
    cloud.iron.lapse('lineage-ana');
    cloud.advance(31 * DAY_MS);

    expect(await assistant.refusal('get_day')).toContain('Musclog Iron has ended');
  });

  it('still reads but adds nothing once today’s space is used up', async () => {
    const cloud = newCloudWithAssistants({ MAX_ROWS_PER_DAY: '-5000' });
    await cloud.linkPhone('ana');
    const assistant = await connectAssistant(cloud, 'ana');

    const refusal = await assistant.refusal('log_weight', { weight: 61, unit: 'kg' });

    expect(refusal).toContain('cannot store more for now');
    expect((await assistant.call('get_day')).weigh_ins).toEqual([]);
  });

  it('counts what it writes towards the account', async () => {
    const { assistant } = await connected();

    await assistant.call('log_weight', { weight: 61, unit: 'kg' });

    const [account] = await rowsIn('accounts');
    expect(account?.rows_written).toBeGreaterThan(0);
    expect(account?.stored_bytes).toBeGreaterThan(0);
  });

  it('is slowed down like a phone when it asks too much', async () => {
    const { cloud, assistant } = await connected();
    cloud.env.RATE_LIMITER = {
      limit: async ({ key }) => ({ success: !key.startsWith('assistant:') }),
    };

    expect((await assistant.post('tools/list')).status).toBe(429);
  });
});
