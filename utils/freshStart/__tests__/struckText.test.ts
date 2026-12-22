import {
  isValidStruckLine,
  parseStruckText,
  struckSpokenLabel,
} from '@/utils/freshStart/struckText';

describe('parseStruckText', () => {
  it('splits a struck word out of a line', () => {
    expect(parseStruckText('New year, ~~new~~ better me')).toEqual([
      { text: 'New year, ', struck: false },
      { text: 'new', struck: true },
      { text: ' better me', struck: false },
    ]);
  });

  it('handles two struck parts in one line', () => {
    expect(parseStruckText('~~a~~ b ~~c~~')).toEqual([
      { text: 'a', struck: true },
      { text: ' b ', struck: false },
      { text: 'c', struck: true },
    ]);
  });

  it('handles a line that starts with a struck part', () => {
    expect(parseStruckText("~~Never miss a day~~ Missed one? The week isn't over")).toEqual([
      { text: 'Never miss a day', struck: true },
      { text: " Missed one? The week isn't over", struck: false },
    ]);
  });

  it('keeps an unpaired trailing delimiter as literal text', () => {
    expect(parseStruckText('a ~~b')).toEqual([{ text: 'a ~~b', struck: false }]);
    expect(parseStruckText('~~a~~ b ~~')).toEqual([
      { text: 'a', struck: true },
      { text: ' b ~~', struck: false },
    ]);
  });

  it('returns one plain segment when there is no delimiter', () => {
    expect(parseStruckText('Plain line')).toEqual([{ text: 'Plain line', struck: false }]);
  });

  it('returns no segments for an empty string', () => {
    expect(parseStruckText('')).toEqual([]);
  });

  it('preserves whitespace inside segments', () => {
    expect(parseStruckText('  ~~ x ~~  ')).toEqual([
      { text: '  ', struck: false },
      { text: ' x ', struck: true },
      { text: '  ', struck: false },
    ]);
  });
});

describe('struckSpokenLabel', () => {
  it('drops struck text and collapses spacing', () => {
    expect(struckSpokenLabel('New year, ~~new~~ better me')).toBe('New year, better me');
  });

  it('trims a line that starts with a struck part', () => {
    expect(struckSpokenLabel('~~Never miss a day~~ Missed one?')).toBe('Missed one?');
  });

  it('returns an empty string for an empty line', () => {
    expect(struckSpokenLabel('')).toBe('');
  });
});

describe('isValidStruckLine', () => {
  it('accepts a line with struck and plain text', () => {
    expect(isValidStruckLine('New year, ~~new~~ better me')).toBe(true);
  });

  it('rejects a line with no struck part', () => {
    expect(isValidStruckLine('New year')).toBe(false);
  });

  it('rejects a line whose struck part is only whitespace', () => {
    expect(isValidStruckLine('New ~~ ~~ year')).toBe(false);
  });

  it('rejects a line with only struck text', () => {
    expect(isValidStruckLine('~~new~~')).toBe(false);
  });

  it('rejects a line whose plain text is only whitespace', () => {
    expect(isValidStruckLine('  ~~new~~  ')).toBe(false);
  });

  it('rejects an unpaired delimiter as a struck part', () => {
    expect(isValidStruckLine('new ~~ better')).toBe(false);
  });

  it('rejects an empty line', () => {
    expect(isValidStruckLine('')).toBe(false);
  });
});
