import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

import {
  MAX_PUSHED_DOCUMENTS,
  type PulledDocument,
  type PushedDocument,
} from '../../../utils/cloud/apiContract';
import type { SyncRow } from '../../../utils/cloud/documentRows';
import { DAY_MS, newCloud } from './fakes/app';
import { countingDb } from './fakes/countingDb';

const NOW = Date.UTC(2026, 0, 15, 12);
const DAY = '2026-01-15';

const log = (id: string, updatedAt = NOW, columns: Record<string, string | number> = {}) => ({
  id,
  updated_at: updatedAt,
  created_at: NOW,
  ...columns,
});

const diary = (...rows: SyncRow[]): PushedDocument => ({
  kind: 'diary_day',
  key: DAY,
  rows: { nutrition_logs: rows },
});

const foods = (...rows: SyncRow[]): PushedDocument => ({
  kind: 'food',
  key: '07',
  rows: { foods: rows },
});

const product = (columns: Record<string, string | number | boolean> = {}): SyncRow => ({
  id: 'openfood:3017620425035',
  updated_at: NOW,
  created_at: NOW,
  name: 'Hazelnut spread',
  calories: 539,
  protein: 6.3,
  source: 'openfood',
  external_id: '3017620425035',
  is_favorite: false,
  ...columns,
});

const rowsOf = (documents: PulledDocument[], table: string) =>
  documents.flatMap(({ rows }) => rows[table] ?? []);

const sharedFoods = async () =>
  (await env.DB.prepare('SELECT id, body FROM shared_foods').all<{ id: string; body: string }>())
    .results;

describe('two phones on one account', () => {
  it('brings what one phone logged to the other, and nothing back to the first', async () => {
    const cloud = newCloud();
    const first = await cloud.linkPhone('ana');
    const second = await cloud.linkPhone('ana');

    expect((await first.sync([diary(log('eggs'))])).documents).toEqual([]);
    const pulled = await second.sync();

    expect(pulled.documents).toEqual([{ ...diary(log('eggs')), seq: 1 }]);
    expect((await second.sync()).documents).toEqual([]);
    expect((await first.sync()).documents).toEqual([]);
  });

  it('tells every phone which copy of the database it talks to', async () => {
    const phone = await newCloud({ SYNC_EPOCH: '7' }).linkPhone('ana');

    expect((await phone.sync()).epoch).toBe('7');
  });

  it('keeps different entries both phones add to one day at the same moment', async () => {
    const cloud = newCloud();
    const first = await cloud.linkPhone('ben');
    const second = await cloud.linkPhone('ben');

    await Promise.all([first.sync([diary(log('eggs'))]), second.sync([diary(log('toast'))])]);
    const third = await cloud.linkPhone('ben');

    expect(
      rowsOf((await third.sync()).documents, 'nutrition_logs')
        .map(({ id }) => id)
        .sort()
    ).toEqual(['eggs', 'toast']);
  });

  it('sends the newer edit back to the phone that pushed an older one', async () => {
    const cloud = newCloud();
    const first = await cloud.linkPhone('cat');
    const second = await cloud.linkPhone('cat');
    await first.sync([diary(log('eggs', NOW - 60_000, { amount: 100 }))]);
    await second.sync();
    await first.sync([diary(log('eggs', NOW - 10_000, { amount: 150 }))]);

    const reply = await second.sync([diary(log('eggs', NOW - 30_000, { amount: 120 }))]);

    expect(rowsOf(reply.documents, 'nutrition_logs')).toEqual([
      log('eggs', NOW - 10_000, { amount: 150 }),
    ]);
  });

  it('carries a deletion and does not bring the entry back', async () => {
    const cloud = newCloud();
    const first = await cloud.linkPhone('dan');
    const second = await cloud.linkPhone('dan');
    await first.sync([diary(log('eggs', NOW - 60_000))]);
    await second.sync();

    await second.sync([diary({ id: 'eggs', updated_at: NOW, gone: 'deleted' })]);
    const reply = await first.sync([diary(log('eggs', NOW - 30_000))]);

    expect(rowsOf(reply.documents, 'nutrition_logs')).toEqual([
      { id: 'eggs', updated_at: NOW, gone: 'deleted' },
    ]);
  });
});

describe('sync', () => {
  it('writes nothing when the same rows are uploaded again', async () => {
    const counting = countingDb(env.DB);
    const cloud = newCloud({ DB: counting.db });
    const phone = await cloud.linkPhone('eve');
    await phone.sync([diary(log('eggs')), foods(product())]);
    counting.reset();

    await phone.sync([diary(log('eggs')), foods(product())]);

    expect(counting.rowsWritten()).toBe(0);
  });

  it('writes two rows per saved document and one for the account', async () => {
    const counting = countingDb(env.DB);
    const cloud = newCloud({ DB: counting.db });
    const phone = await cloud.linkPhone('fay');
    await phone.sync();
    counting.reset();

    await phone.sync([diary(log('eggs')), { ...diary(log('milk')), key: '2026-01-14' }]);

    expect(counting.rowsWritten()).toBe(5);
  });

  it('never shows one account the documents of another', async () => {
    const cloud = newCloud();
    const owner = await cloud.linkPhone('gus');
    await owner.sync([diary(log('eggs'))]);

    const other = await cloud.linkPhone('hal');

    expect((await other.sync()).documents).toEqual([]);
  });

  it('stores the time zone the phone is in', async () => {
    const phone = await newCloud().linkPhone('ida');
    await phone.sync([], { time_zone: 'America/New_York' });

    const zones = await env.DB.prepare('SELECT time_zone FROM accounts').all<{
      time_zone: string;
    }>();
    expect(zones.results.map(({ time_zone }) => time_zone)).toContain('America/New_York');
  });

  it.each([
    ['a negative cursor', { since: -1 }],
    ['an unknown time zone', { time_zone: 'Mars/Olympus' }],
    [
      'too many documents',
      {
        documents: Array.from({ length: MAX_PUSHED_DOCUMENTS + 1 }, (_, index) => ({
          ...diary(log('eggs')),
          key: `day-${index}`,
        })),
      },
    ],
    [
      'too many rows',
      { documents: [diary(...Array.from({ length: 601 }, (_, index) => log(`${index}`)))] },
    ],
    ['one document twice', { documents: [diary(log('eggs')), diary(log('milk'))] }],
    ['a row without an id', { documents: [{ ...diary(), rows: { logs: [{ updated_at: 1 }] } }] }],
    ['a row without updated_at', { documents: [{ ...diary(), rows: { logs: [{ id: 'a' }] } }] }],
    ['a nested value', { documents: [diary({ ...log('eggs'), extra: { a: 1 } } as never)] }],
    ['a bad kind', { documents: [{ ...diary(log('eggs')), kind: '../x' }] }],
    [
      'a table named like a prototype',
      JSON.parse('{"documents":[{"kind":"diary_day","key":"a","rows":{"__proto__":[]}}]}'),
    ],
  ])('refuses %s', async (_, over) => {
    const phone = await newCloud().linkPhone('jo');

    const response = await phone.send(over);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: 'invalid_request' } });
  });
});

describe('the daily and storage limits', () => {
  it('pauses uploads at the limit for everybody but still sends changes', async () => {
    const cloud = newCloud({ MAX_ROWS_PER_DAY: '8' });
    const first = await cloud.linkPhone('kim');
    const second = await cloud.linkPhone('kim');
    const stored = await first.sync([diary(log('eggs'))]);
    expect(stored).toMatchObject({ push: 'stored', documents_left_today: 3 });
    await first.sync([diary(log('milk'))]);

    const paused = await first.sync([diary(log('rice')), foods(product())]);
    expect(paused).toMatchObject({ push: 'paused', documents_left_today: 1 });
    expect(rowsOf((await second.sync()).documents, 'nutrition_logs')).toHaveLength(2);

    cloud.advance(DAY_MS);
    expect(await first.sync([diary(log('rice'))])).toMatchObject({ push: 'stored' });
  });

  it('stops storing when an account is full', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('lea');
    await env.DB.prepare('UPDATE accounts SET stored_bytes = 20000000').run();

    expect(await phone.sync([diary(log('eggs'))])).toMatchObject({ push: 'full' });
  });
});

describe('shared foods', () => {
  it('keeps one row for a product two people sync', async () => {
    const cloud = newCloud();
    const first = await cloud.linkPhone('mia');
    const second = await cloud.linkPhone('ned');

    await first.sync([foods(product())]);
    await second.sync([foods(product({ is_favorite: true }))]);

    expect(await sharedFoods()).toHaveLength(1);
    expect(JSON.stringify(await sharedFoods())).not.toContain('is_favorite');
    const reinstalled = await cloud.linkPhone('ned');
    expect(rowsOf((await reinstalled.sync()).documents, 'foods')).toEqual([
      product({ is_favorite: true }),
    ]);
  });

  it('never shows anyone the numbers of another person', async () => {
    const cloud = newCloud();
    const wrong = await cloud.linkPhone('oli');
    const honest = await cloud.linkPhone('pam');

    await wrong.sync([foods(product({ calories: 1, name: 'Poison', brand: 'Evil' }))]);
    await honest.sync([foods(product())]);

    const reinstalled = await cloud.linkPhone('pam');
    expect(rowsOf((await reinstalled.sync()).documents, 'foods')).toEqual([product()]);
  });

  it('keeps a product somebody edited out of the shared table', async () => {
    const cloud = newCloud();
    const phone = await cloud.linkPhone('quin');

    await phone.sync([foods(product({ name: 'My secret snack', updated_at: NOW + 1000 }))]);

    expect(JSON.stringify(await sharedFoods())).not.toContain('My secret snack');
    const reinstalled = await cloud.linkPhone('quin');
    expect(rowsOf((await reinstalled.sync()).documents, 'foods')).toEqual([
      product({ name: 'My secret snack', updated_at: NOW + 1000 }),
    ]);
  });

  it('keeps a food typed by hand out of the shared table', async () => {
    const phone = await newCloud().linkPhone('ray');

    await phone.sync([foods({ ...product({ name: 'Nonna soup' }), id: crypto.randomUUID() })]);

    expect(JSON.stringify(await sharedFoods())).not.toContain('Nonna soup');
  });
});
