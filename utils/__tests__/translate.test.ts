import type { TFunction } from 'i18next';

import { toTranslate } from '@/utils/translate';

describe('toTranslate', () => {
  const makeT = () => jest.fn(() => 'translated');

  it('calls the translator with only the key when no options are given', () => {
    const t = makeT();
    toTranslate(t as unknown as TFunction)('a.key');

    expect(t.mock.calls[0]).toHaveLength(1);
    expect(t).toHaveBeenCalledWith('a.key');
  });

  it('calls the translator with only the key when options are undefined', () => {
    const t = makeT();
    toTranslate(t as unknown as TFunction)('a.key', undefined);

    expect(t.mock.calls[0]).toHaveLength(1);
    expect(t).toHaveBeenCalledWith('a.key');
  });

  it('passes options through to the translator', () => {
    const t = makeT();
    toTranslate(t as unknown as TFunction)('a.key', { count: 2 });

    expect(t).toHaveBeenCalledWith('a.key', { count: 2 });
  });

  it('returns the translator result', () => {
    const t = makeT();
    expect(toTranslate(t as unknown as TFunction)('a.key')).toBe('translated');
  });
});
