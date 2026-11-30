import { MECHANIC_TYPES, normalizeMechanicType } from '../mechanicType';

describe('normalizeMechanicType', () => {
  it('passes canonical types through unchanged', () => {
    for (const type of MECHANIC_TYPES) {
      expect(normalizeMechanicType(type)).toBe(type);
    }
  });

  it.each([
    ['COMPOUND', 'compound'],
    ['Compound', 'compound'],
    ['  isolation  ', 'isolation'],
    ['\tCaRdIo\n', 'cardio'],
  ])('normalizes casing and surrounding whitespace: %p -> %p', (input, expected) => {
    expect(normalizeMechanicType(input)).toBe(expected);
  });

  it.each([[undefined], [null], [''], ['   '], ['powerlifting'], ['compound-ish']])(
    'collapses missing or unrecognised values to unknown: %p',
    (input) => {
      expect(normalizeMechanicType(input)).toBe('unknown');
    }
  );

  it('keeps the list in the order the feature vector depends on', () => {
    expect([...MECHANIC_TYPES]).toEqual([...MECHANIC_TYPES].sort());
  });
});
