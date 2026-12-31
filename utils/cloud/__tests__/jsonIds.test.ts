import { collectJsonIds, emptyIdSets, replaceJsonIds } from '@/utils/cloud/jsonIds';

const document = JSON.stringify({
  meals: [
    { foodId: 'f1', portionId: 'p1', items: [{ food_id: 'f2', portion_id: 'p2' }] },
    { deep: { nested: [{ foodId: 'f1' }] } },
  ],
  id: 'untouched',
  count: 3,
});

describe('collectJsonIds', () => {
  it('collects food and portion ids from nested arrays and objects', () => {
    const ids = emptyIdSets();

    collectJsonIds(document, ids);

    expect([...ids.foods]).toEqual(['f1', 'f2']);
    expect([...ids.food_portions]).toEqual(['p1', 'p2']);
    expect([...ids.muscles]).toEqual([]);
  });

  it('collects nothing from invalid JSON', () => {
    const ids = emptyIdSets();

    collectJsonIds('{"foodId": ', ids);

    expect(ids).toEqual(emptyIdSets());
  });
});

describe('replaceJsonIds', () => {
  const maps = {
    foods: new Map([['f1', 'F1']]),
    food_portions: new Map([['p2', 'P2']]),
  };

  it('replaces the mapped food and portion ids and leaves the rest', () => {
    expect(JSON.parse(replaceJsonIds(document, maps))).toEqual({
      meals: [
        { foodId: 'F1', portionId: 'p1', items: [{ food_id: 'f2', portion_id: 'P2' }] },
        { deep: { nested: [{ foodId: 'F1' }] } },
      ],
      id: 'untouched',
      count: 3,
    });
  });

  it('returns invalid JSON unchanged', () => {
    expect(replaceJsonIds('not json {', maps)).toBe('not json {');
  });

  it('returns the identical string when nothing changes', () => {
    const spaced = '{ "foodId": "other" }';

    expect(replaceJsonIds(spaced, maps)).toBe(spaced);
    expect(replaceJsonIds(spaced, {})).toBe(spaced);
  });
});
