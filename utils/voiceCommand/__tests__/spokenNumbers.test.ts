import {
  ARTICLE_WORDS,
  CONNECTOR_WORDS,
  foldSpoken,
  HALF_WORDS,
  normalizeSpoken,
  numberWordValue,
  readFigure,
  tokenizeSpoken,
  toAsciiDigits,
} from '@/utils/voiceCommand/spokenNumbers';

describe('toAsciiDigits', () => {
  it('turns Arabic-Indic digits into ASCII', () => {
    expect(toAsciiDigits('٣٠ دقيقة')).toBe('30 دقيقة');
  });

  it('turns Extended Arabic-Indic digits into ASCII', () => {
    expect(toAsciiDigits('۵ km')).toBe('5 km');
  });

  it('turns full-width digits into ASCII', () => {
    expect(toAsciiDigits('５０００ ｍ')).toBe('5000 ｍ');
  });

  it('turns the full-width comma into an ASCII comma and the Arabic decimal separator into a point', () => {
    expect(toAsciiDigits('５，５')).toBe('5,5');
    expect(toAsciiDigits('٥٫٥')).toBe('5.5');
  });

  it('leaves ordinary text alone', () => {
    expect(toAsciiDigits('5,5 km')).toBe('5,5 km');
  });
});

describe('numberWordValue', () => {
  it.each([
    ['en', 'three', 3],
    ['en', 'twenty', 20],
    ['de', 'dreißig', 30],
    ['de', 'fünf', 5],
    ['nl', 'vijftien', 15],
    ['nl', 'zeven', 7],
    ['es', 'veinte', 20],
    ['es', 'dieciséis', 16],
    ['pt-BR', 'trinta', 30],
    ['pt-BR', 'doze', 12],
    ['fr', 'soixante', 60],
    ['fr', 'quinze', 15],
    ['it', 'quaranta', 40],
    ['it', 'sedici', 16],
    ['pl', 'dwadzieścia', 20],
    ['pl', 'siedem', 7],
    ['ru', 'двадцать', 20],
    ['ru', 'одиннадцать', 11],
    ['tr', 'yirmi', 20],
    ['tr', 'beş', 5],
  ])('reads a %s number word %s', (_language, word, value) => {
    expect(numberWordValue(foldSpoken(word))).toBe(value);
  });

  it('reads an unlisted word as no number', () => {
    expect(numberWordValue(foldSpoken('kilometer'))).toBeNull();
  });
});

describe('word tables', () => {
  it('holds a half word in each Latin and Cyrillic language', () => {
    for (const word of [
      'half',
      'halb',
      'halve',
      'media',
      'meia',
      'demi',
      'mezza',
      'pół',
      'половина',
      'yarım',
    ]) {
      expect(HALF_WORDS.has(foldSpoken(word))).toBe(true);
    }
  });

  it('holds an article in each Latin language that has one', () => {
    for (const word of ['an', 'eine', 'een', 'una', 'uma', 'une', 'uno']) {
      expect(ARTICLE_WORDS.has(foldSpoken(word))).toBe(true);
    }
  });

  it('holds a connector in each Latin and Cyrillic language', () => {
    for (const word of ['and', 'und', 'en', 'y', 'e', 'et', 'i', 'и', 've']) {
      expect(CONNECTOR_WORDS.has(foldSpoken(word))).toBe(true);
    }
  });
});

describe('normalizeSpoken', () => {
  it('writes a.m. and p.m. the way the tokenizer reads them', () => {
    expect(normalizeSpoken('At 8 A.M. and 9 p. m.')).toBe('at 8 am and 9 pm');
  });
});

describe('readFigure', () => {
  const figure = (sentence: string, index = 0) => readFigure(tokenizeSpoken(sentence), index);

  it.each([
    ['82', { value: 82, length: 1 }],
    ['82,4', { value: 82.4, length: 1 }],
    ['eighty two', { value: 82, length: 2 }],
    ['eighty two and a half', { value: 82.5, length: 5 }],
    ['82 and a half', { value: 82.5, length: 4 }],
    ['eighty two point four', { value: 82.4, length: 4 }],
    ['82 point 4 5', { value: 82.45, length: 4 }],
    ['21 virgule 5', { value: 21.5, length: 3 }],
  ])('reads %s', (sentence, expected) => {
    expect(figure(sentence)).toEqual(expected);
  });

  it('leaves a decimal word that has no digits after it unread', () => {
    expect(figure('21 point')).toEqual({ value: 21, length: 1 });
    expect(figure('21 point of')).toEqual({ value: 21, length: 1 });
  });

  it('leaves a decimal after a figure that already has a decimal', () => {
    expect(figure('21.5 point 5')).toEqual({ value: 21.5, length: 1 });
  });

  it('is null where there is no figure', () => {
    expect(figure('weight')).toBeNull();
    expect(figure('weight', 5)).toBeNull();
  });
});
