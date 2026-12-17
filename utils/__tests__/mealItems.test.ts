import type { TrackedMeal, TrackMealIngredient } from '../coachAI';
import {
  buildCandidateList,
  containingMatch,
  exactMatches,
  type NumberedItem,
  pickTiedCandidate,
  type SavedCandidate,
  readListedItems,
  readMatchReply,
  tagEstimatedMeals,
} from '../mealItems';

const meal = (id: string, names: string[], favorite = false): SavedCandidate => ({
  kind: 'meal',
  id,
  names,
  favorite,
});

const food = (id: string, names: string[], favorite = false): SavedCandidate => ({
  kind: 'food',
  id,
  names,
  favorite,
});

const ingredient = (name: string, grams = 100): TrackMealIngredient => ({
  name,
  grams,
  kcal: 100,
  protein: 5,
  carbs: 10,
  fat: 2,
});

describe('readListedItems', () => {
  const options = { maxItems: 3, fallbackMealType: 'snack' as const };

  it('refuses a missing or empty list', () => {
    expect(readListedItems({}, options)).toBeNull();
    expect(readListedItems({ items: [] }, options)).toBeNull();
    expect(readListedItems(null, options)).toBeNull();
  });

  it('refuses more dishes than the limit', () => {
    const items = Array.from({ length: 4 }, (_, index) => ({ name: `Dish ${index}`, phrase: 'x' }));

    expect(readListedItems({ items }, options)).toBeNull();
  });

  it('refuses the whole list when one entry has no name', () => {
    expect(
      readListedItems({ items: [{ name: 'Rice' }, { name: '   ', phrase: 'x' }] }, options)
    ).toBeNull();
  });

  it('keeps grams only when they are above zero and at most 5000', () => {
    const result = readListedItems(
      {
        items: [
          { name: 'A', grams: 1 },
          { name: 'B', grams: 5000 },
          { name: 'C', grams: 0 },
          { name: 'D', grams: 5001 },
          { name: 'E', grams: '200' },
        ],
      },
      { maxItems: 10, fallbackMealType: 'snack' }
    );

    expect(result?.map((item) => item.grams)).toEqual([1, 5000, undefined, undefined, undefined]);
  });

  it('defaults the phrase to the name and falls back on an unknown meal type', () => {
    const [item] =
      readListedItems({ items: [{ name: '  Oat   porridge ', mealType: 'brunch' }] }, options) ??
      [];

    expect(item).toEqual({
      name: 'Oat porridge',
      phrase: 'Oat porridge',
      mealType: 'snack',
    });
  });

  it('keeps the english name and the stated meal type', () => {
    const [item] =
      readListedItems(
        {
          items: [
            { name: 'Овсянка', englishName: 'Oatmeal', phrase: 'овсянка 80 г', mealType: 'dinner' },
          ],
        },
        options
      ) ?? [];

    expect(item).toEqual({
      name: 'Овсянка',
      englishName: 'Oatmeal',
      phrase: 'овсянка 80 г',
      mealType: 'dinner',
    });
  });
});

describe('exactMatches', () => {
  it('matches a candidate by the english name of the dish', () => {
    const candidates = [food('f1', ['Hähnchenbrust', 'Chicken breast'])];

    expect(
      exactMatches({ name: 'Hähnchenbrust', englishName: 'Chicken breast' }, candidates)
    ).toEqual([candidates[0]]);
    expect(exactMatches({ name: 'Pollo', englishName: 'chicken breast' }, candidates)).toEqual([
      candidates[0],
    ]);
  });

  it('prefers saved meals over foods with the same name', () => {
    const candidates = [food('f1', ['Oats']), meal('m1', ['oats'])];

    expect(exactMatches({ name: 'Oats' }, candidates)).toEqual([candidates[1]]);
  });

  it('returns the foods when no meal has the name', () => {
    const candidates = [food('f1', ['Oats']), food('f2', ['OATS'])];

    expect(exactMatches({ name: 'oats' }, candidates)).toEqual(candidates);
  });

  it('does not match a dish to a candidate with an extra word', () => {
    expect(exactMatches({ name: 'grilled chicken' }, [food('f1', ['chicken'])])).toEqual([]);
  });

  it('does not drop stop words such as without', () => {
    expect(exactMatches({ name: 'without sugar' }, [food('f1', ['sugar'])])).toEqual([]);
    expect(exactMatches({ name: 'sugar' }, [food('f1', ['without sugar'])])).toEqual([]);
  });
});

describe('pickTiedCandidate', () => {
  it('takes a favorite over a more recently logged entry', () => {
    const tied = [food('recent', ['Rice']), food('fav', ['Rice'], true)];
    const lastLogged = new Map([
      ['recent', 900],
      ['fav', 100],
    ]);

    expect(pickTiedCandidate(tied, lastLogged)?.id).toBe('fav');
  });

  it('takes the one logged last when favorites do not decide', () => {
    const tied = [food('old', ['Rice']), food('new', ['Rice'])];
    const lastLogged = new Map([
      ['old', 100],
      ['new', 900],
    ]);

    expect(pickTiedCandidate(tied, lastLogged)?.id).toBe('new');
  });

  it('returns nothing for no candidates', () => {
    expect(pickTiedCandidate([], new Map())).toBeUndefined();
  });
});

describe('containingMatch', () => {
  it('finds the one saved meal that holds every word of the dish', () => {
    const candidates = [meal('m1', ['Chicken rice bowl']), meal('m2', ['Oatmeal'])];

    expect(containingMatch({ name: 'chicken rice' }, candidates)).toBe(candidates[0]);
  });

  it('finds a favorite food that holds every word', () => {
    const candidates = [food('f1', ['Greek yogurt, plain'], true)];

    expect(containingMatch({ name: 'greek yogurt' }, candidates)).toBe(candidates[0]);
  });

  it('refuses when two saved entries hold every word', () => {
    const candidates = [meal('m1', ['Chicken rice bowl']), meal('m2', ['Spicy chicken rice'])];

    expect(containingMatch({ name: 'chicken rice' }, candidates)).toBeUndefined();
  });

  it('does not count a food that is not a favorite', () => {
    expect(containingMatch({ name: 'chicken' }, [food('f1', ['Chicken breast'])])).toBeUndefined();
  });

  it('matches Cyrillic words', () => {
    const candidates = [meal('m1', ['Овсянка с молоком'])];

    expect(containingMatch({ name: 'овсянка' }, candidates)).toBe(candidates[0]);
    expect(containingMatch({ name: 'овсянка, молоко' }, candidates)).toBeUndefined();
  });
});

describe('buildCandidateList', () => {
  it('lists meals first, one ref per line, with pipes and line breaks removed', () => {
    const candidates = [
      food('f1', ['Apple | green\nsmall']),
      meal('m1', ['Breakfast bowl']),
      food('f2', ['Banana']),
    ];

    const list = buildCandidateList(candidates, 10);

    expect(list.listing).toBe('1|Breakfast bowl\n2|Apple green small\n3|Banana');
    expect(list.byRef.get(1)?.id).toBe('m1');
    expect(list.byRef.get(3)?.id).toBe('f2');
  });

  it('caps the list at the given number of entries', () => {
    const candidates = [meal('m1', ['A']), meal('m2', ['B']), food('f1', ['C'])];

    const list = buildCandidateList(candidates, 2);

    expect(list.byRef.size).toBe(2);
    expect(list.listing.split('\n')).toHaveLength(2);
    expect(list.byRef.has(3)).toBe(false);
  });
});

describe('readMatchReply', () => {
  const byRef = new Map<number, SavedCandidate>([
    [1, meal('m1', ['Bowl'])],
    [2, food('f1', ['Banana'])],
  ]);

  it('maps a one-based dish number to the saved entry it names', () => {
    const matches = readMatchReply(
      {
        matches: [
          { item: 2, ref: 1 },
          { item: 1, ref: 2 },
        ],
      },
      2,
      byRef
    );

    expect([...matches.keys()].sort()).toEqual([0, 1]);
    expect(matches.get(1)?.id).toBe('m1');
    expect(matches.get(0)?.id).toBe('f1');
  });

  it('treats ref 0 as no match', () => {
    expect(readMatchReply({ matches: [{ item: 1, ref: 0 }] }, 1, byRef).size).toBe(0);
  });

  it('ignores an unknown ref or an item outside the list', () => {
    const matches = readMatchReply(
      {
        matches: [
          { item: 1, ref: 9 },
          { item: 5, ref: 1 },
          { item: 0, ref: 1 },
        ],
      },
      2,
      byRef
    );

    expect(matches.size).toBe(0);
  });

  it('keeps the first answer for an item that is named twice', () => {
    const matches = readMatchReply(
      {
        matches: [
          { item: 1, ref: 1 },
          { item: 1, ref: 2 },
        ],
      },
      1,
      byRef
    );

    expect(matches.get(0)?.id).toBe('m1');
  });

  it('reads nothing from a reply without a matches list', () => {
    expect(readMatchReply({ matches: 'x' }, 1, byRef).size).toBe(0);
    expect(readMatchReply(null, 1, byRef).size).toBe(0);
  });
});

describe('tagEstimatedMeals', () => {
  const pizza: NumberedItem = {
    index: 1,
    name: 'Pizza',
    phrase: 'two slices of pizza',
    mealType: 'dinner',
    grams: 300,
  };

  it('tags a meal aligned by name with the dish it answers', () => {
    const meals: TrackedMeal[] = [
      { mealType: 'snack', mealName: 'pizza', ingredients: [ingredient('Dough')] },
    ];

    const [tagged] = tagEstimatedMeals(meals, [pizza], { saidAll: false });

    expect(tagged.mealType).toBe('dinner');
    expect(tagged.mealName).toBe('Pizza');
    expect(tagged.ingredients[0].item).toEqual({ index: 1, name: 'Pizza', said: true });
  });

  it('marks the dish as said only when the grams came from the person or saidAll is set', () => {
    const meals: TrackedMeal[] = [
      { mealType: 'snack', mealName: 'Pizza', ingredients: [ingredient('Dough')] },
    ];
    const unsaid: NumberedItem = { ...pizza, grams: undefined };

    const [fromSaidAll] = tagEstimatedMeals(meals, [unsaid], { saidAll: true });
    const [unspoken] = tagEstimatedMeals(meals, [unsaid], { saidAll: false });

    expect(fromSaidAll.ingredients[0].item?.said).toBe(true);
    expect(unspoken.ingredients[0].item?.said).toBe(false);
  });

  it('leaves a meal that answers no dish unchanged', () => {
    const salad: TrackedMeal = {
      mealType: 'lunch',
      mealName: 'Salad',
      ingredients: [ingredient('Lettuce')],
    };

    const soup: NumberedItem = { index: 2, name: 'Soup', phrase: 'soup', mealType: 'lunch' };

    const [result] = tagEstimatedMeals([salad], [pizza, soup], { saidAll: false });

    expect(result).toBe(salad);
  });
});
