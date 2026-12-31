import { isNestedTooDeep, MAX_JSON_DEPTH, parseBoundedJson } from '../boundedJson';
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
