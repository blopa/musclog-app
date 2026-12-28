import {
  bestFoodTableMatch,
  buildFoodTableIndex,
  type FoodTableEntry,
  matchFoodTable,
} from '@/utils/foodTable/foodTableMatch';

const match = (entries: FoodTableEntry[], query: string) =>
  matchFoodTable(buildFoodTableIndex(entries), query);

describe('matchFoodTable', () => {
  const eggplant: FoodTableEntry[] = [
    { code: 501, names: ['Aubergine, raw', 'Eggplant, raw'] },
    { code: 900, names: ['Courgette, raw', 'Zucchini, raw'] },
  ];

  it('finds a food by any of its names and returns its code', () => {
    expect(match(eggplant, 'aubergine')).toBe(501);
    expect(match(eggplant, 'eggplant')).toBe(501);
    expect(match(eggplant, 'courgette')).toBe(900);
    expect(match(eggplant, 'zucchini')).toBe(900);
  });

  it('answers by an alias only when all of its words were asked for', () => {
    const index = buildFoodTableIndex([
      { code: 1, names: ['Coffee whitener, powder'], aliases: ['coffee mate'] },
      { code: 2, names: ['Coffee, brewed'] },
    ]);

    expect(matchFoodTable(index, 'coffee')).toBe(2);
    expect(matchFoodTable(index, 'coffee mate')).toBe(1);
  });

  it('matches in the words of another language', () => {
    const index = buildFoodTableIndex(
      [
        { code: 1, names: ['Riz blanc, cuit'] },
        { code: 2, names: ['Riz blanc, sec'] },
      ],
      'fr'
    );

    expect(matchFoodTable(index, 'du riz blanc')).toBe(1);
    expect(matchFoodTable(index, 'riz blanc sec')).toBe(2);
  });

  it('scores each name on its own instead of merging the words of all names', () => {
    const index = buildFoodTableIndex(eggplant);

    expect(bestFoodTableMatch(index, 'aubergine eggplant')?.wordShare).toBeLessThan(1);
    expect(matchFoodTable(index, 'aubergine eggplant')).toBeNull();
  });

  it('refuses a candidate below the minimum word share but still reports it', () => {
    const index = buildFoodTableIndex([{ code: 7, names: ['Apple, raw'] }]);

    expect(matchFoodTable(index, 'apple strudel')).toBeNull();
    expect(bestFoodTableMatch(index, 'apple strudel')?.code).toBe(7);
  });

  it.each(['', 'Рис', 'with the'])('finds nothing without usable words: "%s"', (query) => {
    const index = buildFoodTableIndex([{ code: 7, names: ['Rice with the works'] }]);

    expect(bestFoodTableMatch(index, query)).toBeNull();
    expect(matchFoodTable(index, query)).toBeNull();
  });

  it('folds plurals and accents', () => {
    const entries = [
      { code: 1, names: ['Strawberry, raw'] },
      { code: 2, names: ['Tomato puree'] },
    ];

    expect(match(entries, 'Strawberries')).toBe(1);
    expect(match(entries, 'tomato purée')).toBe(2);
  });

  it('prefers the cooked entry unless the query asks for dry', () => {
    const entries = [
      { code: 1, names: ['Rice, white, dry'] },
      { code: 2, names: ['Rice, white, cooked'] },
    ];

    expect(match(entries, 'white rice')).toBe(2);
    expect(match(entries, 'dry white rice')).toBe(1);
  });

  it('avoids a fat cut unless the query says fat', () => {
    const entries = [
      { code: 1, names: ['Beef, fat'] },
      { code: 2, names: ['Beef, brisket, lean'] },
    ];

    expect(match(entries, 'beef')).toBe(2);
    expect(match(entries, 'beef fat')).toBe(1);
  });

  it('prefers the entry whose head word was asked for', () => {
    const entries = [
      { code: 1, names: ['Cracker, milk'] },
      { code: 2, names: ['Milk, fluid, whole'] },
    ];

    expect(match(entries, 'milk')).toBe(2);
  });
});
