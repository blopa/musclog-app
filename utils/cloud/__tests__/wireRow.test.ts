import type { SyncedTable } from '@/utils/cloud/syncedTables';
import { type Column, keepOnThisPhone, sentColumns, toWireRow } from '@/utils/cloud/wireRow';

const columns: Column[] = [
  { name: 'name', type: 'string' },
  { name: 'brand', type: 'string' },
  { name: 'amount', type: 'number' },
  { name: 'is_favorite', type: 'boolean' },
  { name: 'is_archived', type: 'boolean' },
  { name: 'image_url', type: 'string' },
  { name: 'external_id', type: 'string' },
  { name: 'updated_at', type: 'number' },
];

const spec: SyncedTable = { place: () => undefined, phoneOnly: ['external_id'] };

const row = {
  id: 'a',
  name: 'Oats',
  brand: null,
  amount: '12.5',
  is_favorite: 1,
  is_archived: 0,
  image_url: 'file:///photo.jpg',
  external_id: 'health-1',
  updated_at: 1000.6,
};

describe('sentColumns', () => {
  it('leaves out the columns that stay on the phone', () => {
    expect(sentColumns(columns, spec).map(({ name }) => name)).not.toContain('external_id');
    expect(sentColumns(columns, spec)).toHaveLength(columns.length - 1);
  });
});

describe('toWireRow', () => {
  it('sends typed values without nulls, local images or phone only columns', () => {
    expect(toWireRow(spec, columns, row)).toStrictEqual({
      id: 'a',
      name: 'Oats',
      amount: 12.5,
      is_favorite: true,
      is_archived: false,
      updated_at: 1001,
    });
  });

  it('sends an https image', () => {
    const shared = { ...row, image_url: 'https://example.com/a.jpg' };

    expect(toWireRow(spec, columns, shared).image_url).toBe('https://example.com/a.jpg');
  });

  it('keeps a number stored in a string column a number', () => {
    expect(toWireRow(spec, columns, { ...row, name: 7 }).name).toBe(7);
  });

  it('strips pictures from a column that may hold them', () => {
    const chat: SyncedTable = { place: () => undefined, mayHoldPictures: ['name'] };
    const message = JSON.stringify({ text: 'hi', image: 'aGVsbG8=' });

    expect(toWireRow(chat, columns, { ...row, name: message }).name).toBe('{"text":"hi"}');
  });
});

describe('keepOnThisPhone', () => {
  const pulled = { id: 'a', name: 'New', external_id: 'other' };

  it('takes phone only columns from the local row', () => {
    expect(keepOnThisPhone(columns, spec, pulled, row).external_id).toBe('health-1');
    expect(keepOnThisPhone(columns, spec, pulled, {}).external_id).toBeNull();
  });

  it('keeps the local image file when none was pulled', () => {
    expect(keepOnThisPhone(columns, spec, pulled, row).image_url).toBe('file:///photo.jpg');
  });

  it('takes the pulled image over the local file', () => {
    const image = 'https://example.com/a.jpg';

    expect(keepOnThisPhone(columns, spec, { ...pulled, image_url: image }, row).image_url).toBe(
      image
    );
  });

  it('does not bring back a shared image that was removed', () => {
    const local = { ...row, image_url: 'https://example.com/a.jpg' };

    expect(keepOnThisPhone(columns, spec, pulled, local).image_url).toBeUndefined();
  });
});
