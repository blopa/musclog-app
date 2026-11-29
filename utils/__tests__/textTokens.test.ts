import { COMBINING_MARKS, foldSpoken, spokenWords, stripDiacritics } from '@/utils/textTokens';

describe('stripDiacritics', () => {
  it('strips combining diacritics while preserving case and non-diacritic characters', () => {
    expect(stripDiacritics('Sentadilla Búlgara — Haltères')).toBe('Sentadilla Bulgara — Halteres');
    expect(stripDiacritics('Жим Лёжа Й')).toBe('Жим Лежа И');
    expect(stripDiacritics('plain ASCII 123')).toBe('plain ASCII 123');
    expect('e\u0301'.replace(COMBINING_MARKS, '')).toBe('e');
  });

  it('returns the input unchanged when String.prototype.normalize is unavailable', () => {
    const spy = jest.spyOn(String.prototype, 'normalize').mockImplementation(() => {
      throw new TypeError('normalize is not supported');
    });

    try {
      expect(stripDiacritics('Café')).toBe('Café');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('foldSpoken', () => {
  it('lowercases and strips combining diacritics', () => {
    expect(foldSpoken('PIĘĆ Dieciséis BÚLGARA')).toBe('piec dieciseis bulgara');
  });
});

describe('spokenWords', () => {
  it('folds words into a whitespace-split set and drops empty tokens', () => {
    expect(spokenWords('  Één   twee\n\tDRIE  één ')).toEqual(new Set(['een', 'twee', 'drie']));
  });

  it('returns an empty set for empty or whitespace-only strings', () => {
    expect(spokenWords('')).toEqual(new Set());
    expect(spokenWords('   \t\n ')).toEqual(new Set());
  });
});
