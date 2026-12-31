import {
  CLOCK_SLACK_MS,
  type DocumentRows,
  mergeRows,
  type SyncRow,
} from '@/utils/cloud/documentRows';

const now = 1_800_000_000_000;

const row = (updatedAt: number, over: Partial<SyncRow> = {}): SyncRow => ({
  id: 'a',
  updated_at: updatedAt,
  name: 'Oats',
  ...over,
});

const doc = (...rows: SyncRow[]): DocumentRows => ({ foods: rows });

const merge = (stored: DocumentRows, incoming: DocumentRows, known?: Record<string, string[]>) =>
  mergeRows(stored, incoming, { known, now });

describe('mergeRows', () => {
  it('adds a new row', () => {
    expect(merge({}, doc(row(10)))).toEqual({
      rows: doc(row(10)),
      changed: true,
      superseded: false,
    });
  });

  it('replaces the whole row with a newer one', () => {
    const outcome = merge(doc(row(10, { brand: 'Quaker' })), doc(row(20, { name: 'Rice' })));
    expect(outcome).toEqual({
      rows: doc(row(20, { name: 'Rice' })),
      changed: true,
      superseded: false,
    });
  });

  it('ignores an older row and reports it as superseded', () => {
    const stored = doc(row(20));
    expect(merge(stored, doc(row(10, { name: 'Rice' })))).toEqual({
      rows: stored,
      changed: false,
      superseded: true,
    });
  });

  it('changes nothing for the identical row', () => {
    const stored = doc(row(10));
    expect(merge(stored, doc(row(10)))).toEqual({
      rows: stored,
      changed: false,
      superseded: false,
    });
  });

  it('treats null, missing and undefined columns as the same', () => {
    const stored = doc(row(10, { brand: null, barcode: undefined }));
    expect(merge(stored, doc(row(10, { fiber: null })))).toEqual({
      rows: stored,
      changed: false,
      superseded: false,
    });
  });

  it('lets a tombstone win a tie against a live row', () => {
    const gone = row(10, { gone: 'deleted' });
    expect(merge(doc(row(10)), doc(gone))).toEqual({
      rows: doc(gone),
      changed: true,
      superseded: false,
    });
    expect(merge(doc(gone), doc(row(10)))).toEqual({
      rows: doc(gone),
      changed: false,
      superseded: true,
    });
  });

  it('keeps the stored row when a different live row ties with it', () => {
    const stored = doc(row(10));
    expect(merge(stored, doc(row(10, { name: 'Rice' })))).toEqual({
      rows: stored,
      changed: false,
      superseded: true,
    });
  });

  it('brings a row back with an edit newer than its tombstone', () => {
    const outcome = merge(doc(row(10, { gone: 'deleted' })), doc(row(11)));
    expect(outcome).toEqual({ rows: doc(row(11)), changed: true, superseded: false });
  });

  it('stores a timestamp from the future as now and reports it as superseded', () => {
    const outcome = merge({}, doc(row(now + CLOCK_SLACK_MS + 1)));
    expect(outcome).toEqual({ rows: doc(row(now)), changed: true, superseded: true });
  });

  it('keeps a timestamp that is ahead within the slack', () => {
    const outcome = merge({}, doc(row(now + CLOCK_SLACK_MS)));
    expect(outcome).toEqual({
      rows: doc(row(now + CLOCK_SLACK_MS)),
      changed: true,
      superseded: false,
    });
  });

  it('keeps a column the pushing phone does not know and reports it as superseded', () => {
    const outcome = merge(doc(row(10, { added_later: 5 })), doc(row(20)), {
      foods: ['id', 'updated_at', 'name'],
    });
    expect(outcome).toEqual({
      rows: doc(row(20, { added_later: 5 })),
      changed: true,
      superseded: true,
    });
  });

  it('drops a column the pushing phone knows and left out', () => {
    const outcome = merge(doc(row(10, { brand: 'Quaker' })), doc(row(20)), {
      foods: ['id', 'updated_at', 'name', 'brand'],
    });
    expect(outcome).toEqual({ rows: doc(row(20)), changed: true, superseded: false });
  });

  it('leaves tables that were not sent as they were', () => {
    const stored: DocumentRows = { foods: [row(10)], meals: [row(10, { id: 'm' })] };
    const outcome = merge(stored, doc(row(20)));
    expect(outcome.rows.meals).toBe(stored.meals);
  });

  it('does not mutate its inputs', () => {
    const stored = doc(row(10, { added_later: 5 }));
    const incoming = doc(row(now + CLOCK_SLACK_MS + 1), row(20, { id: 'b' }));
    const before = structuredClone({ stored, incoming });
    merge(stored, incoming, { foods: ['id', 'updated_at', 'name'] });
    expect({ stored, incoming }).toEqual(before);
  });

  it.each<[string, SyncRow, SyncRow]>([
    ['two edits at different times', row(10), row(20, { name: 'Rice' })],
    ['a deletion after an edit', row(10, { name: 'Rice' }), row(20, { gone: 'deleted' })],
    ['an edit after a deletion', row(10, { gone: 'destroyed' }), row(20)],
    ['a tie between an edit and a deletion', row(10), row(10, { gone: 'moved' })],
    ['the same edit from both', row(10), row(10)],
    ['edits of different rows', row(10), row(20, { id: 'b' })],
  ])('ends the same whichever phone arrives first for %s', (_name, first, second) => {
    const byId = (rows: DocumentRows) => [...rows.foods].sort((a, b) => a.id.localeCompare(b.id));
    const oneWay = merge(merge(doc(row(1)), doc(first)).rows, doc(second)).rows;
    const otherWay = merge(merge(doc(row(1)), doc(second)).rows, doc(first)).rows;
    expect(byId(oneWay)).toEqual(byId(otherWay));
  });
});
