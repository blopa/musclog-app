import { createExecutionContext, env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

import { entitlementForLineage, entitlementForSession } from '../src/cloudEntitlements';
import { mintSessionToken, SESSION_TTL_MS } from '../src/identity/token';
import { CloudEntitlements } from '../src/index';
import { makeCtx, type TestDeps } from './fakes/ctx';
import { harness, newDevice } from './fakes/device';
import { DAY_MS, seed, wipe } from './fakes/seed';

beforeEach(() => wipe(env.DB));

const HOUR = 3_600_000;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function enrolled() {
  const h = harness();
  const d = newDevice();
  const sub = h.rc.addSubscription(d.rcId, { id: 'sub_main' });
  const first = (await (await h.enroll(d)).json()) as Json;
  h.rc.calls.getSubscription = 0;
  h.rc.calls.listTransactions = 0;
  const period = (await env.DB.prepare('SELECT lineage_key, period_end FROM periods').first<{
    lineage_key: string;
    period_end: number;
  }>())!;
  const ctx = (over: Partial<typeof env> = {}) => makeCtx({ deps: h.deps, env: over });
  return {
    h,
    d,
    sub,
    ctx,
    token: first.session_token as string,
    lineage: period.lineage_key,
    active: { status: 'active', lineageKey: period.lineage_key, validUntil: period.period_end },
  };
}

const freshToken = async (deps: TestDeps, rcId: string, secret = env.SESSION_HMAC_KEY) =>
  (await mintSessionToken(secret, rcId, deps.now())).token;

function renew(h: Awaited<ReturnType<typeof enrolled>>['h'], subId: string): number {
  h.deps.advance(31 * DAY_MS);
  const now = h.deps.now();
  h.rc.setTransactions(subId, [
    h.rc.tx({ id: 'tx_old' }),
    h.rc.tx({ id: 'tx_renewal', purchased_at: now - DAY_MS, expiration_date: now + 29 * DAY_MS }),
  ]);
  return now + 29 * DAY_MS;
}

describe('entitlementForSession', () => {
  it('an active session, from D1 alone, with exactly status, lineage key and valid until', async () => {
    const { h, ctx, token, active } = await enrolled();
    const answer = await entitlementForSession(ctx(), token);
    expect(answer).toEqual(active);
    expect(Object.keys(answer).sort()).toEqual(['lineageKey', 'status', 'validUntil']);
    expect(h.rc.calls.getSubscription).toBe(0);
  });

  it('expired, malformed and forged tokens are lapsed', async () => {
    const { h, d, ctx, token } = await enrolled();
    const forged = await freshToken(h.deps, d.rcId, 'another-secret-0123456789abcdef0123456789');
    for (const bad of ['', 'v1.a.b', forged]) {
      expect(await entitlementForSession(ctx(), bad)).toEqual({ status: 'lapsed' });
    }
    h.deps.advance(SESSION_TTL_MS + 1);
    expect(await entitlementForSession(ctx(), token)).toEqual({ status: 'lapsed' });
  });

  it('a token signed by the previous key is accepted only while it is configured', async () => {
    const { ctx, token, active } = await enrolled();
    const rotated = { SESSION_HMAC_KEY: 'rotated-session-hmac-key-0123456789abcdef' };
    expect(
      await entitlementForSession(
        ctx({ ...rotated, SESSION_HMAC_KEY_PREVIOUS: env.SESSION_HMAC_KEY }),
        token
      )
    ).toEqual(active);
    expect(await entitlementForSession(ctx(rotated), token)).toEqual({ status: 'lapsed' });
  });

  it('a revoked or unknown device is lapsed', async () => {
    const { h, ctx, token } = await enrolled();
    const unknown = await freshToken(h.deps, newDevice().rcId);
    expect(await entitlementForSession(ctx(), unknown)).toEqual({ status: 'lapsed' });
    await env.DB.prepare(`UPDATE devices SET status = 'revoked'`).run();
    expect(await entitlementForSession(ctx(), token)).toEqual({ status: 'lapsed' });
  });

  it('a lapsed subscription is lapsed', async () => {
    const { h, d, sub, ctx } = await enrolled();
    h.rc.remove(sub.id);
    h.deps.advance(31 * DAY_MS);
    const token = await freshToken(h.deps, d.rcId);
    expect(await entitlementForSession(ctx(), token)).toEqual({ status: 'lapsed' });
  });

  it('a renewal not seen yet is discovered through one re-verify', async () => {
    const { h, d, sub, ctx, lineage } = await enrolled();
    const validUntil = renew(h, sub.id);
    const token = await freshToken(h.deps, d.rcId);
    expect(await entitlementForSession(ctx(), token)).toEqual({
      status: 'active',
      lineageKey: lineage,
      validUntil,
    });
    expect(h.rc.calls.getSubscription).toBe(1);
  });

  it('RevenueCat down with no live period is unavailable, never lapsed', async () => {
    const { h, d, ctx } = await enrolled();
    h.rc.unavailable = true;
    h.deps.advance(31 * DAY_MS);
    const token = await freshToken(h.deps, d.rcId);
    expect(await entitlementForSession(ctx(), token)).toEqual({ status: 'unavailable' });
  });
});

describe('entitlementForLineage', () => {
  it('asks RevenueCat again and answers from the period that covers now', async () => {
    const { h, ctx, lineage, active } = await enrolled();
    const answer = await entitlementForLineage(ctx(), lineage);
    expect(answer).toEqual(active);
    expect(Object.keys(answer).sort()).toEqual(['lineageKey', 'status', 'validUntil']);
    expect(h.rc.calls.getSubscription).toBe(1);
  });

  it('a renewal is discovered through RevenueCat', async () => {
    const { h, sub, ctx, lineage } = await enrolled();
    const validUntil = renew(h, sub.id);
    expect(await entitlementForLineage(ctx(), lineage)).toEqual({
      status: 'active',
      lineageKey: lineage,
      validUntil,
    });
  });

  it('a refund is lapsed although the period has not ended', async () => {
    const { h, sub, ctx, lineage } = await enrolled();
    h.rc.update(sub.id, { gives_access: false });
    expect(await entitlementForLineage(ctx(), lineage)).toEqual({ status: 'lapsed' });
  });

  it('RevenueCat down is unavailable', async () => {
    const { h, ctx, lineage } = await enrolled();
    h.rc.unavailable = true;
    expect(await entitlementForLineage(ctx(), lineage)).toEqual({ status: 'unavailable' });
  });

  it('unverified revenue with a live period stays active', async () => {
    const { h, sub, ctx, lineage, active } = await enrolled();
    h.rc.setTransactions(sub.id, [h.rc.tx({ id: 'tx_no_revenue', revenue_in_usd: null })]);
    expect(await entitlementForLineage(ctx(), lineage)).toEqual(active);
  });

  it('unverified revenue with no live period is unavailable, never lapsed', async () => {
    const { h, sub, ctx, lineage } = await enrolled();
    h.deps.advance(31 * DAY_MS);
    const now = h.deps.now();
    h.rc.setTransactions(sub.id, [
      h.rc.tx({
        id: 'tx_renewal',
        purchased_at: now - DAY_MS,
        expiration_date: now + 29 * DAY_MS,
        revenue_in_usd: null,
      }),
    ]);
    expect(await entitlementForLineage(ctx(), lineage)).toEqual({ status: 'unavailable' });
    expect(h.deps.logs.at(-1)).toMatchObject({ status: 503, code: 'entitlement_unavailable' });
  });

  it('an unknown lineage is lapsed without a RevenueCat call', async () => {
    const h = harness();
    expect(await entitlementForLineage(makeCtx({ deps: h.deps }), 'f'.repeat(64))).toEqual({
      status: 'lapsed',
    });
    expect(h.rc.calls.getSubscription).toBe(0);
  });

  it('logs hold no rc_id, token or full lineage key', async () => {
    const { h, d, ctx, token, lineage } = await enrolled();
    h.deps.logs.length = 0;
    await entitlementForSession(ctx(), token);
    await entitlementForLineage(ctx(), lineage);
    expect(h.deps.logs.map((l) => [l.route, l.status])).toEqual([
      ['internal/entitlement', 200],
      ['internal/entitlement', 200],
    ]);
    const text = JSON.stringify(h.deps.logs);
    for (const secret of [d.rcId, token, lineage]) expect(text).not.toContain(secret);
  });
});

describe('CloudEntitlements entrypoint', () => {
  const entrypoint = (over: Record<string, unknown> = {}) =>
    new CloudEntitlements(createExecutionContext(), { ...env, ...over });

  async function paidSession() {
    const now = Date.now();
    const { rc } = await seed(env.DB, { start: now - DAY_MS, end: now + DAY_MS });
    return (await mintSessionToken(env.SESSION_HMAC_KEY, rc, now - HOUR / 2)).token;
  }

  it('still answers while the hosted AI kill switch is off', async () => {
    const token = await paidSession();
    const answer = await entrypoint({ HOSTED_AI_ENABLED: 'false' }).verifySession(token);
    expect(answer.status).toBe('active');
  });

  it('an invalid config is unavailable', async () => {
    const worker = entrypoint({ AI_CONFIG_JSON: '{}' });
    expect(await worker.verifySession(await paidSession())).toEqual({ status: 'unavailable' });
    expect(await worker.checkLineage('lin-pk1')).toEqual({ status: 'unavailable' });
  });

  it('an unexpected error is answered unavailable, never thrown', async () => {
    const DB = {
      prepare: () => {
        throw new Error('boom');
      },
    };
    expect(await entrypoint({ DB }).checkLineage('lin-pk1')).toEqual({ status: 'unavailable' });
  });
});
