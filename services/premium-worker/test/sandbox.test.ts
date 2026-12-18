import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

import { isBreakerOpen } from '../src/breaker';
import { runDaily, runQuarterHourly } from '../src/cron';
import { computePeriodCaps } from '../src/finance';
import { ensurePeriod } from '../src/billing/periods';
import { selectEnrollSubscription } from '../src/billing/subscription';
import { reserve, type ReserveInput } from '../src/ledger';
import { parseConfig } from '../src/configSchema';
import { OFFICIAL_OPENROUTER_BASE_URL, OFFICIAL_REVENUECAT_BASE_URL } from '../src/config';
import { DAY_MS, NOW, makeCtx, testConfig, testDeps } from './fakes/ctx';
import { fakeRevenueCat } from './fakes/revenuecat';
import { harness, newDevice } from './fakes/device';
import { fakeOpenRouter, jsonCompletion } from './fakes/openrouter';
import { call, onlyReservation, reservations } from './chatHarness';
import { DAY, getPeriod, seed, wipe } from './fakes/seed';

const db = env.DB;

const SANDBOX_CONFIG = testConfig({
  revenuecat: {
    environments: ['sandbox', 'production'],
    sandbox: { period_cap_u: 250_000, total_cap_u: 1_000_000 },
  },
});

beforeEach(async () => {
  await wipe(db);
});

const metaValue = async (key: string) =>
  (await db.prepare('SELECT value FROM meta WHERE key = ?1').bind(key).first<{ value: string }>())
    ?.value;

let n = 0;
const rin = (o: Partial<ReserveInput> = {}): ReserveInput => ({
  pk: 'pk1',
  id: 'sbx' + ++n,
  rc: 'rc1',
  bh: 'bh',
  r: 100,
  hold: 'h' + ++n,
  now: NOW,
  day: DAY,
  maxReq: 1000,
  maxInflight: 1000,
  ...o,
});

async function markSandbox(pk: string): Promise<void> {
  await db.prepare('UPDATE periods SET sandbox = 1 WHERE payment_key = ?1').bind(pk).run();
}

describe('sandbox period creation', () => {
  it('gives a sandbox purchase the fixed budget, even without revenue', async () => {
    const rc = fakeRevenueCat();
    const sub = rc.sub('rc1', { environment: 'sandbox' });
    const txs = [rc.tx({ revenue_in_usd: null })];
    const ctx = makeCtx({ config: SANDBOX_CONFIG, deps: testDeps() });
    const { paymentKey } = await ensurePeriod(ctx, sub, txs, NOW);
    const row = await getPeriod(db, paymentKey);
    expect(row).toMatchObject({
      sandbox: 1,
      cap_u: 250_000,
      early_cap_u: 250_000,
      daily_cap_u: 250_000,
      early_until: 0,
    });
  });

  it('accepts a period_cap_u of 1', async () => {
    const rc = fakeRevenueCat();
    const sub = rc.sub('rc1', { environment: 'sandbox' });
    const config = testConfig({
      revenuecat: {
        environments: ['sandbox', 'production'],
        sandbox: { period_cap_u: 1, total_cap_u: 1 },
      },
    });
    const ctx = makeCtx({ config, deps: testDeps() });
    const { paymentKey } = await ensurePeriod(ctx, sub, [rc.tx()], NOW);
    expect(await getPeriod(db, paymentKey)).toMatchObject({ sandbox: 1, cap_u: 1, daily_cap_u: 1 });
  });

  it('keeps a production purchase revenue-derived and sandbox=0 under the same config', async () => {
    const rc = fakeRevenueCat();
    const sub = rc.sub('rc1', { environment: 'production' });
    const tx = rc.tx();
    const ctx = makeCtx({ config: SANDBOX_CONFIG, deps: testDeps() });
    const expected = computePeriodCaps(
      { proceedsUsd: tx.revenue_in_usd?.proceeds, grossUsd: tx.revenue_in_usd?.gross },
      SANDBOX_CONFIG.finance,
      { purchasedAt: tx.purchased_at, isFirstPeriodOfLineage: true }
    );
    if (!expected.ok) throw new Error('expected revenue caps');
    const { paymentKey } = await ensurePeriod(ctx, sub, [tx], NOW);
    const row = await getPeriod(db, paymentKey);
    expect(row.sandbox).toBe(0);
    expect(row.cap_u).toBe(expected.caps.cap_u);
    expect(row.cap_u).not.toBe(250_000);
  });

  it('keeps a sandbox purchase revenue-derived and sandbox=0 when there is no sandbox budget (staging)', async () => {
    const rc = fakeRevenueCat();
    const sub = rc.sub('rc1', { environment: 'sandbox' });
    const tx = rc.tx();
    const config = testConfig({ revenuecat: { environments: ['sandbox', 'production'] } });
    const expected = computePeriodCaps(
      { proceedsUsd: tx.revenue_in_usd?.proceeds, grossUsd: tx.revenue_in_usd?.gross },
      config.finance,
      { purchasedAt: tx.purchased_at, isFirstPeriodOfLineage: true }
    );
    if (!expected.ok) throw new Error('expected revenue caps');
    const ctx = makeCtx({ config, deps: testDeps() });
    const { paymentKey } = await ensurePeriod(ctx, sub, [tx], NOW);
    const row = await getPeriod(db, paymentKey);
    expect(row.sandbox).toBe(0);
    expect(row.cap_u).toBe(expected.caps.cap_u);
  });
});

describe('selectEnrollSubscription with sandbox purchases', () => {
  const rc = fakeRevenueCat();

  it('prefers the production subscription over a qualifying sandbox one', () => {
    const sb = rc.sub('rc1', { environment: 'sandbox' });
    const pr = rc.sub('rc1', { environment: 'production' });
    const r = selectEnrollSubscription([sb, pr], 'rc1', SANDBOX_CONFIG);
    expect(r).toEqual({ ok: true, sub: pr });
  });

  it('refuses two sandbox subscriptions with entitlement_unavailable', () => {
    const a = rc.sub('rc1', { environment: 'sandbox' });
    const b = rc.sub('rc1', { environment: 'sandbox' });
    expect(selectEnrollSubscription([a, b], 'rc1', SANDBOX_CONFIG)).toEqual({
      ok: false,
      status: 503,
      code: 'entitlement_unavailable',
    });
  });

  it('accepts a single sandbox subscription', () => {
    const sb = rc.sub('rc1', { environment: 'sandbox' });
    expect(selectEnrollSubscription([sb], 'rc1', SANDBOX_CONFIG)).toEqual({ ok: true, sub: sb });
  });
});

describe('a test purchase from enroll to a coach reply', () => {
  const over = { AI_CONFIG_JSON: JSON.stringify(SANDBOX_CONFIG) };

  async function enrollSandbox() {
    const h = harness();
    const d = newDevice();
    h.rc.addSubscription(d.rcId, { environment: 'sandbox', store: 'app_store' }, [
      h.rc.tx({ revenue_in_usd: null }),
    ]);
    const res = await h.enroll(d, over);
    expect(res.status).toBe(200);
    const { session_token } = (await res.json()) as { session_token: string };
    h.deps.openrouter = fakeOpenRouter(jsonCompletion(0.00123));
    return { h, token: session_token };
  }

  it('answers the first message and charges the sandbox period', async () => {
    const { h, token } = await enrollSandbox();
    const { res, done } = await call({ config: SANDBOX_CONFIG, deps: h.deps, token });
    expect(res.status).toBe(200);
    await done();
    expect(await onlyReservation()).toMatchObject({ state: 'settled', settled_u: 1230 });
    const p = await db
      .prepare('SELECT sandbox, spent_u FROM periods')
      .first<{ sandbox: number; spent_u: number }>();
    expect(p).toEqual({ sandbox: 1, spent_u: 1230 });
  });

  it('refuses the message once all sandbox periods have used the shared total', async () => {
    const { h, token } = await enrollSandbox();
    await seed(db, { pk: 'other', rc: 'rcOther' });
    await markSandbox('other');
    await db.prepare("UPDATE periods SET spent_u = 1_000_000 WHERE payment_key = 'other'").run();
    const { res, done } = await call({ config: SANDBOX_CONFIG, deps: h.deps, token });
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ error: { code: 'daily_limit' } });
    await done();
    expect(await reservations()).toHaveLength(0);
  });
});

describe('reserve against the sandbox total', () => {
  it('refuses a reservation that pushes sandbox spend over sandboxTotalU', async () => {
    await seed(db, { pk: 'a', rc: 'rcA' });
    await seed(db, { pk: 'b', rc: 'rcB' });
    await markSandbox('a');
    await markSandbox('b');
    await db.prepare("UPDATE periods SET spent_u = 100_000 WHERE payment_key = 'b'").run();
    const out = await reserve(db, rin({ pk: 'a', rc: 'rcA', r: 200_000, sandboxTotalU: 250_000 }));
    expect(out.outcome).toBe('daily_limit');
  });

  it('admits a reservation that fits within sandboxTotalU', async () => {
    await seed(db, { pk: 'a', rc: 'rcA' });
    await seed(db, { pk: 'b', rc: 'rcB' });
    await markSandbox('a');
    await markSandbox('b');
    await db.prepare("UPDATE periods SET spent_u = 100_000 WHERE payment_key = 'b'").run();
    const out = await reserve(db, rin({ pk: 'a', rc: 'rcA', r: 100_000, sandboxTotalU: 250_000 }));
    expect(out.outcome).toBe('admitted');
  });

  it('admits nothing from a sandbox period when sandboxTotalU is omitted', async () => {
    await seed(db, { pk: 'a', rc: 'rcA' });
    await markSandbox('a');
    const out = await reserve(db, rin({ pk: 'a', rc: 'rcA', r: 100 }));
    expect(out.outcome).toBe('daily_limit');
  });

  it('does not count sandbox periods that ended more than a day ago', async () => {
    await seed(db, { pk: 'live', rc: 'rcL' });
    await seed(db, { pk: 'old', rc: 'rcO', end: NOW - DAY_MS - 1 });
    await markSandbox('live');
    await markSandbox('old');
    await db.prepare("UPDATE periods SET spent_u = 5_000_000 WHERE payment_key = 'old'").run();
    const out = await reserve(
      db,
      rin({ pk: 'live', rc: 'rcL', r: 100_000, sandboxTotalU: 250_000 })
    );
    expect(out.outcome).toBe('admitted');
  });

  it('leaves a production period unaffected by the sandbox total', async () => {
    await seed(db, { pk: 'real', rc: 'rcR' });
    await seed(db, { pk: 'sb', rc: 'rcS' });
    await markSandbox('sb');
    await db.prepare("UPDATE periods SET spent_u = 250_000 WHERE payment_key = 'sb'").run();
    const out = await reserve(db, rin({ pk: 'real', rc: 'rcR', r: 100, sandboxTotalU: 1000 }));
    expect(out.outcome).toBe('admitted');
  });
});

describe('sandbox spend and the revenue breaker', () => {
  it('sandbox spend alone with no real revenue does not open the breaker', async () => {
    await seed(db, { pk: 'sb', rc: 'rcS' });
    await markSandbox('sb');
    await db.prepare("UPDATE periods SET spent_u = 5_000_000 WHERE payment_key = 'sb'").run();
    await runQuarterHourly(makeCtx({ config: SANDBOX_CONFIG, deps: testDeps() }));
    expect(await isBreakerOpen(db)).toBe(false);
  });

  it('a large sandbox net_proceeds_u does not raise the allowance for real over-spend', async () => {
    await seed(db, { pk: 'real', rc: 'rcR', cap: 1_000_000 });
    await db.prepare("UPDATE periods SET spent_u = 1_200_000 WHERE payment_key = 'real'").run();
    await seed(db, { pk: 'sb', rc: 'rcS', cap: 1_000_000, netProceeds: 100_000_000 });
    await markSandbox('sb');
    await runQuarterHourly(makeCtx({ config: SANDBOX_CONFIG, deps: testDeps() }));
    expect(await isBreakerOpen(db)).toBe(true);
    expect(await metaValue('breaker_reason')).toBe('global_spend');
  });
});

describe('runDaily and sandbox subscribers', () => {
  it('sandbox periods do not count toward max_subscribers', async () => {
    await seed(db, { pk: 'a', rc: 'rcA' });
    await seed(db, { pk: 'b', rc: 'rcB' });
    await markSandbox('a');
    await markSandbox('b');
    const config = testConfig({ limits: { max_subscribers: 2 } });
    await runDaily(makeCtx({ config, deps: testDeps() }));
    expect(await metaValue('accepting_new')).toBe('1');
  });
});

describe('parseConfig sandbox rules in production', () => {
  const OFFICIAL = {
    OPENROUTER_BASE_URL: OFFICIAL_OPENROUTER_BASE_URL,
    REVENUECAT_BASE_URL: OFFICIAL_REVENUECAT_BASE_URL,
  };
  const prod = (cfg: unknown) =>
    parseConfig({
      AI_CONFIG_JSON: JSON.stringify(cfg),
      WORKER_ENV: 'production',
      ...OFFICIAL,
    } as Parameters<typeof parseConfig>[0]);

  const prodCfg = (revenuecat: object) =>
    testConfig({ revenuecat: { product_ids: ['prod_x'], ...revenuecat } });

  it('accepts production and sandbox with the sandbox block', () => {
    const r = prod(
      prodCfg({
        environments: ['production', 'sandbox'],
        sandbox: { period_cap_u: 250_000, total_cap_u: 1_000_000 },
      })
    );
    expect(r.ok).toBe(true);
  });

  it('rejects production and sandbox without the sandbox block', () => {
    const r = prod(prodCfg({ environments: ['production', 'sandbox'] }));
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.errors.join('\n')).toContain('revenuecat.sandbox');
  });

  it('rejects sandbox alone with the sandbox block', () => {
    const r = prod(
      prodCfg({
        environments: ['sandbox'],
        sandbox: { period_cap_u: 250_000, total_cap_u: 1_000_000 },
      })
    );
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.errors.join('\n')).toContain('revenuecat.environments');
  });

  it('rejects total_cap_u below period_cap_u', () => {
    const r = prod(
      prodCfg({
        environments: ['production', 'sandbox'],
        sandbox: { period_cap_u: 500_000, total_cap_u: 250_000 },
      })
    );
    expect(r.ok).toBe(false);
  });
});
