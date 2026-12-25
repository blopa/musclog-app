import { keepIfEqual } from '@/utils/keepIfEqual';

describe('keepIfEqual', () => {
  it('keeps the previous object when every value is the same', () => {
    const previous = { ready: false, next: 5, track: null };

    expect(keepIfEqual(previous, { ready: false, next: 5, track: null })).toBe(previous);
  });

  it('takes the next object when a value changed', () => {
    const next = { ready: true, next: 5 };

    expect(keepIfEqual({ ready: false, next: 5 }, next)).toBe(next);
  });

  it('takes the next object when the keys differ', () => {
    const next: Record<string, number | undefined> = { a: 1, c: undefined };

    expect(keepIfEqual({ a: 1, b: undefined }, next)).toBe(next);
  });

  it('takes the first value', () => {
    const next = { a: 1 };

    expect(keepIfEqual(null, next)).toBe(next);
  });
});
