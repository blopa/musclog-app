import { truncateCodePoints } from '@/utils/truncateCodePoints';

describe('truncateCodePoints', () => {
  it('returns the full string when it fits within the code-point limit', () => {
    expect(truncateCodePoints('abc💪', 4)).toBe('abc💪');
    expect(truncateCodePoints('abc💪', 10)).toBe('abc💪');
  });

  it('truncates by Unicode code points without splitting surrogate-pair emojis', () => {
    const text = 'abc💪def';
    expect(truncateCodePoints(text, 4)).toBe('abc💪');
    expect(truncateCodePoints(text, 3)).toBe('abc');
    expect(truncateCodePoints('💪🔥🍕', 2)).toBe('💪🔥');
    expect(() => encodeURIComponent(truncateCodePoints('💪🔥🍕', 2))).not.toThrow();
  });

  it('returns an empty string for non-positive limits or empty input', () => {
    expect(truncateCodePoints('abc', 0)).toBe('');
    expect(truncateCodePoints('abc', -5)).toBe('');
    expect(truncateCodePoints('', 10)).toBe('');
  });
});
