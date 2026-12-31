import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

import type { DocumentRows } from '../../../utils/cloud/documentRows';
import type { DocumentAddress } from '../src/documentCipher';
import { DocumentStore } from '../src/documentStore';
import { hex } from '../src/encoding';
import { newAccount } from './fakes/accountRow';

interface Place extends DocumentAddress {
  accountId: string;
}

const storeFor = ({ accountId }: Place, db = env.DB, secret = env.DOCUMENT_KEY_SECRET) =>
  new DocumentStore(db, secret, accountId);

const newPlace = async (key = '2026-01-15'): Promise<Place> => ({
  accountId: await newAccount(),
  kind: 'diary_day',
  key,
});

const names = (rows: DocumentRows | undefined) => (rows?.logs ?? []).map(({ id }) => id).sort();

const read = async (place: Place, store = storeFor(place)) => names((await store.read([place]))[0]);

const add = (place: Place, id: string, db = env.DB) =>
  storeFor(place, db).save([
    {
      address: place,
      revise: (current) => ({ logs: [...(current.logs ?? []), { id, updated_at: 1 }] }),
    },
  ]);

const rowOf = ({ accountId, kind, key }: Place) =>
  env.DB.prepare(
    'SELECT seq, version, hex(body) AS body FROM documents WHERE account_id = ?1 AND kind = ?2 AND doc_key = ?3'
  )
    .bind(accountId, kind, key)
    .first<{ seq: number; version: number; body: string }>();

const copyRow = (from: Place, to: Place) =>
  env.DB.prepare(
    `INSERT INTO documents (account_id, kind, doc_key, seq, version, body)
     SELECT ?4, ?5, ?6, 1000, version, body FROM documents
     WHERE account_id = ?1 AND kind = ?2 AND doc_key = ?3`
  )
    .bind(from.accountId, from.kind, from.key, to.accountId, to.kind, to.key)
    .run();

describe('DocumentStore', () => {
  it('reads a missing document as empty', async () => {
    const place = await newPlace();
    expect(await storeFor(place).read([place])).toEqual([{}]);
  });

  it('reads several documents back in the order asked for', async () => {
    const first = await newPlace('2026-01-15');
    const second = { ...first, key: '2026-01-16' };
    await add(first, 'oats');
    await add(second, 'milk');

    const rows = await storeFor(first).read([second, { ...first, key: '2026-01-17' }, first]);

    expect(rows.map(names)).toEqual([['milk'], [], ['oats']]);
  });

  it('counts versions and writes nothing when a revision leaves a document alone', async () => {
    const place = await newPlace();
    await add(place, 'oats');
    await add(place, 'milk');
    const before = await rowOf(place);
    expect(before?.version).toBe(2);

    const { outcomes, cost } = await storeFor(place).save([{ address: place, revise: () => null }]);

    expect(outcomes).toEqual([{ status: 'unchanged', address: place, previousSeq: 2 }]);
    expect(cost).toEqual({ rows: 0, bytes: 0 });
    expect(await rowOf(place)).toEqual(before);
  });

  it('grows seq by one across the documents of one account, apart from other accounts', async () => {
    const first = await newPlace('2026-01-15');
    const second = { ...first, key: '2026-01-16' };
    const other = await newPlace();

    await add(first, 'oats');
    await add(second, 'milk');
    await add(other, 'rice');
    expect((await rowOf(first))?.seq).toBe(1);
    expect((await rowOf(second))?.seq).toBe(2);
    expect((await rowOf(other))?.seq).toBe(1);

    await add(first, 'egg');
    expect((await rowOf(first))?.seq).toBe(3);
  });

  it('gives each document of one save its own seq and reports what it cost', async () => {
    const first = await newPlace('2026-01-15');
    const second = { ...first, key: '2026-01-16' };

    const { outcomes, cost } = await storeFor(first).save(
      [first, second].map((address) => ({
        address,
        revise: () => ({ logs: [{ id: 'oats', updated_at: 1 }] }),
      }))
    );

    expect(outcomes.map((outcome) => 'seq' in outcome && outcome.seq)).toEqual([1, 2]);
    expect(cost.rows).toBe(4);
    const stored = await Promise.all([rowOf(first), rowOf(second)]);
    expect(cost.bytes).toBe(stored.reduce((sum, row) => sum + (row?.body.length ?? 0) / 2, 0));
  });

  it('keeps both of two concurrent first writes and of two concurrent changes', async () => {
    const place = await newPlace();

    await Promise.all([add(place, 'oats'), add(place, 'milk')]);
    expect(await read(place)).toEqual(['milk', 'oats']);

    await Promise.all([add(place, 'egg'), add(place, 'rice')]);
    expect(await read(place)).toEqual(['egg', 'milk', 'oats', 'rice']);
    expect((await rowOf(place))?.version).toBe(4);
  });

  it('refuses a document that is too large and saves the others', async () => {
    const small = await newPlace('2026-01-15');
    const large = { ...small, key: '2026-01-16' };
    const noise = Array.from({ length: 300 }, () =>
      hex(crypto.getRandomValues(new Uint8Array(1000)))
    );

    const { outcomes } = await storeFor(small).save([
      {
        address: large,
        revise: () => ({
          logs: noise.map((text, index) => ({ id: `${index}`, updated_at: 1, text })),
        }),
      },
      { address: small, revise: () => ({ logs: [{ id: 'oats', updated_at: 1 }] }) },
    ]);

    expect(outcomes.map(({ status }) => status)).toEqual(['too_large', 'saved']);
    expect(await rowOf(large)).toBeNull();
    expect(await read(small)).toEqual(['oats']);
  });

  it('pages changes in order and says when there are more', async () => {
    const accountId = await newAccount();
    const places = Array.from({ length: 30 }, (_, index) => ({
      accountId,
      kind: 'diary_day',
      key: `day-${index}`,
    }));
    for (const place of places) {
      await add(place, 'oats');
    }

    const store = storeFor(places[0]!);
    const first = await store.changedSince(0);
    const second = await store.changedSince(first.seq);

    expect(first).toMatchObject({ seq: 24, more: true });
    expect(second).toMatchObject({ seq: 30, more: false });
    expect([...first.documents, ...second.documents].map(({ key }) => key)).toEqual(
      places.map(({ key }) => key)
    );
    expect(await store.changedSince(30)).toEqual({ seq: 30, more: false, documents: [] });
  });

  it('leaves out documents the phone already knows but moves past them', async () => {
    const place = await newPlace();
    await add(place, 'oats');

    const page = await storeFor(place).changedSince(0, new Set([`${place.kind}/${place.key}`]));

    expect(page).toEqual({ seq: 1, more: false, documents: [] });
  });

  it('does not show a document to another account asking for the same kind and key', async () => {
    const place = await newPlace();
    await add(place, 'oats');

    expect(await read({ ...place, accountId: crypto.randomUUID() })).toEqual([]);
  });

  it.each([
    ['the row of another account', { accountId: 'another-account' }],
    ['another key', { key: '2026-01-16' }],
  ])('cannot open a body copied onto %s', async (_, over) => {
    const place = await newPlace();
    await add(place, 'oats');
    const copy = { ...place, ...over };
    await copyRow(place, copy);

    await expect(read(copy)).rejects.toThrow();
  });

  it('cannot open a body with another secret', async () => {
    const place = await newPlace();
    await add(place, 'oats');

    await expect(read(place, storeFor(place, env.DB, 'another-secret'))).rejects.toThrow();
  });

  it('gives up as busy when another writer always wins', async () => {
    let writes = 0;
    const contended = {
      prepare: (sql: string) => env.DB.prepare(sql),
      batch: async () => {
        writes += 1;
        return [{ results: [] }];
      },
    } as unknown as D1Database;

    await expect(add(await newPlace(), 'oats', contended)).rejects.toMatchObject({ code: 'busy' });
    expect(writes).toBe(5);
  });
});

describe('documents that are saved together', () => {
  let first: Place;
  let second: Place;

  beforeEach(async () => {
    first = await newPlace('2026-01-15');
    second = { ...first, key: '2026-01-16' };
  });

  const interruptedOnce = (interrupt: () => Promise<unknown>): D1Database => {
    let isInterrupted = false;

    return {
      prepare: (sql: string) => env.DB.prepare(sql),
      batch: async (statements: D1PreparedStatement[]) => {
        if (!isInterrupted) {
          isInterrupted = true;
          await interrupt();
        }

        return env.DB.batch(statements);
      },
    } as unknown as D1Database;
  };

  const move = (db: D1Database) => {
    let moving = '';

    return storeFor(first, db).saveTogether([
      {
        address: first,
        revise: ({ logs = [] }) => {
          moving = logs[0]?.id ?? '';

          if (!moving) {
            throw new Error('nothing to move');
          }

          return { logs: logs.slice(1) };
        },
      },
      { address: second, revise: () => ({ logs: [{ id: moving, updated_at: 2 }] }) },
    ]);
  };

  it('starts over with what another writer left in one of them', async () => {
    await add(first, 'oats');

    const { cost } = await move(
      interruptedOnce(() =>
        storeFor(first).save([
          { address: first, revise: () => ({ logs: [{ id: 'milk', updated_at: 2 }] }) },
        ])
      )
    );

    expect(await read(first)).toEqual([]);
    expect(await read(second)).toEqual(['milk']);
    expect(cost.rows).toBe(4);
  });

  it('leaves nothing behind when the other writer took away what was moving', async () => {
    await add(first, 'oats');

    const moving = move(
      interruptedOnce(() =>
        storeFor(first).save([{ address: first, revise: () => ({ logs: [] }) }])
      )
    );

    await expect(moving).rejects.toThrow('nothing to move');
    expect(await read(second)).toEqual([]);
  });

  it('starts over when another writer creates the second one', async () => {
    await add(first, 'oats');

    await move(interruptedOnce(() => add(second, 'rice')));

    expect(await read(first)).toEqual([]);
    expect(await read(second)).toEqual(['oats']);
  });

  it('are all refused when one is too large', async () => {
    const noise = Array.from({ length: 6_000 }, () => ({
      id: crypto.randomUUID(),
      updated_at: 1,
      text: crypto.randomUUID() + crypto.randomUUID(),
    }));

    const saving = storeFor(first).saveTogether([
      { address: first, revise: () => ({ logs: [{ id: 'oats', updated_at: 1 }] }) },
      { address: second, revise: () => ({ logs: noise }) },
    ]);

    await expect(saving).rejects.toMatchObject({ code: 'body_too_large' });
    expect(await rowOf(first)).toBeNull();
  });
});
