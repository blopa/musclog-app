import { lazyRecord } from '@/utils/lazyRecord';

function countingLoaders(names: string[], calls: string[]) {
  return Object.fromEntries(
    names.map((name) => [
      name,
      () => {
        calls.push(name);
        return { name };
      },
    ])
  ) as Record<string, () => { name: string }>;
}

describe('lazyRecord', () => {
  it('lists keys without calling any loader', () => {
    const calls: string[] = [];
    const record = lazyRecord(countingLoaders(['de-DE', 'en-US', 'ru-RU'], calls));

    expect(Object.keys(record)).toEqual(['de-DE', 'en-US', 'ru-RU']);
    expect('ru-RU' in record).toBe(true);
    expect('xx-XX' in record).toBe(false);
    expect(calls).toEqual([]);
  });

  it('loads only the key that is read, and only once', () => {
    const calls: string[] = [];
    const record = lazyRecord(countingLoaders(['de-DE', 'en-US', 'ru-RU'], calls));

    const first = record['de-DE'];
    const second = record['de-DE'];

    expect(first).toBe(second);
    expect(first).toEqual({ name: 'de-DE' });
    expect(calls).toEqual(['de-DE']);
  });

  it('loads every value when entries or values are read', () => {
    const calls: string[] = [];
    const record = lazyRecord(countingLoaders(['de-DE', 'en-US', 'ru-RU'], calls));

    expect(Object.values(record).map((value) => value.name)).toEqual(['de-DE', 'en-US', 'ru-RU']);
    expect(calls).toEqual(['de-DE', 'en-US', 'ru-RU']);

    calls.length = 0;
    expect(Object.entries(record).map(([key]) => key)).toEqual(['de-DE', 'en-US', 'ru-RU']);
    expect(calls).toEqual([]);
  });

  it('keeps keys in the order they were given', () => {
    const calls: string[] = [];
    const record = lazyRecord(countingLoaders(['tr-TR', 'de-DE', 'en-US'], calls));

    expect(Object.keys(record)).toEqual(['tr-TR', 'de-DE', 'en-US']);
  });
});
