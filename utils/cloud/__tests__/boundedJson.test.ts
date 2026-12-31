import { isNestedTooDeep, MAX_JSON_DEPTH, parseBoundedJson } from '../boundedJson';
import { isSendableRow, MAX_TEXT_LENGTH } from '../documentRows';
import { collectJsonIds, emptyIdSets, replaceJsonIds } from '../jsonIds';
import { withoutPictures } from '../pictures';

const nested = (depth: number) => `${'['.repeat(depth)}${']'.repeat(depth)}`;

describe('bounded JSON', () => {
  it('refuses text nested past the limit and ignores brackets inside strings', () => {
    expect(isNestedTooDeep(nested(MAX_JSON_DEPTH))).toBe(false);
    expect(isNestedTooDeep(nested(MAX_JSON_DEPTH + 1))).toBe(true);
    expect(isNestedTooDeep(JSON.stringify({ text: nested(1_000) }))).toBe(false);
    expect(parseBoundedJson(nested(MAX_JSON_DEPTH + 1))).toBeUndefined();
  });

  it('keeps a hostile value from overflowing the stack', () => {
    const hostile = `{"image":"x","a":${nested(200_000)}}`;

    expect(() => collectJsonIds(hostile, emptyIdSets())).not.toThrow();
    expect(replaceJsonIds(hostile, {})).toBe(hostile);
    expect(withoutPictures(hostile)).toBe(hostile);
  });
});

describe('a row that may travel', () => {
  const row = { id: 'a', updated_at: 1, name: 'Eggs', calories: 70, is_favorite: false };

  it('accepts an ordinary row', () => {
    expect(isSendableRow(row)).toBe(true);
  });

  it.each([
    ['a date in the year 3000', { date: Date.UTC(3000, 0) }],
    ['a birthday before 1970', { date_of_birth: Date.UTC(1950, 4, 2) }],
    ['zero', { calories: 0, micros_json: '{"iron":0}' }],
  ])('accepts %s', (_, columns) => {
    expect(isSendableRow({ ...row, ...columns })).toBe(true);
  });

  it.each([
    ['a text that is too long', { name: 'a'.repeat(MAX_TEXT_LENGTH + 1) }],
    ['JSON nested too deep', { micros_json: nested(MAX_JSON_DEPTH + 1) }],
    ['an infinite number', { calories: Infinity }],
    ['a number past exact integers', { calories: 1e300 }],
    ['not a number', { calories: NaN }],
    ['a nested value', { extra: { a: 1 } }],
    ['a reserved column', { constructor: 'x' }],
    ['negative calories', { calories: -1 }],
    ['a negative nutrient in a list', { logged_micros_json: '{"iron":-2}' }],
    ['a date before 1900', { date: Date.UTC(-3000, 0) }],
    ['a date past the year 9999', { started_at: Date.UTC(10_000, 0) }],
    ['too many columns', Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`c${i}`, i]))],
  ])('refuses %s', (_, columns) => {
    expect(isSendableRow({ ...row, ...columns })).toBe(false);
  });
});
