import { storedMealCarbs } from '@/utils/carbsConvention';
import {
  buildOpenHttpsUrl,
  OPEN_LINK_BASE_URL,
  OPEN_LINK_SUGGESTED_MAX_CHARS,
} from '@/utils/openLink';

import {
  buildFoodLogDocumentSchema,
  FOOD_LOG_MAJOR,
  FOOD_LOG_SCHEMA_ID,
  MAX_FOOD_LOG_BYTES,
  MAX_FOODS,
  MAX_MEALS,
  MEAL_NAME_MAX,
} from '../contract';
import {
  buildFoodLogInstructions,
  buildFoodLogJsonSchema,
  FOOD_LOG_FILE_NAME,
  FOOD_LOG_INSTRUCTIONS_REVISION,
} from '../instructions';
import {
  partitionResolved,
  mealNameFromFoods,
  toTrackMealIngredients,
  toIngredients,
} from '../logPlan';
import { trackedMealTotals } from '@/utils/trackedMealTotals';
import { parseFoodLogText } from '../parse';

const chicken = {
  name: 'Grilled chicken breast',
  grams: 150,
  calories: 248,
  protein: 46,
  carbs: 0,
  fat: 5.4,
  fiber: 0,
};
const rice = { name: 'White rice', grams: 200, calories: 260, protein: 5, carbs: 56, fat: 0.6 };

const document = (meal: Record<string, unknown> = {}, root: Record<string, unknown> = {}) => ({
  schema: FOOD_LOG_SCHEMA_ID,
  version: FOOD_LOG_MAJOR,
  meals: [{ foods: [chicken, rice], ...meal }],
  ...root,
});

const dayDocument = (meals: unknown[]) => document({}, { meals });

const parse = (value: unknown) => parseFoodLogText(JSON.stringify(value));

const parsedMeals = (value: unknown) => {
  const result = parse(value);
  if (!result.ok) {
    throw new Error(result.error);
  }

  return result.log.meals;
};

describe('parseFoodLogText', () => {
  it('reads a log and keeps the documented fields', () => {
    const result = parse(
      document({ mealType: 'lunch', mealName: '  Chicken and rice  ', time: '13:05' })
    );

    expect(result).toEqual({
      ok: true,
      skippedFoods: 0,
      log: {
        meals: [
          {
            mealType: 'lunch',
            mealName: 'Chicken and rice',
            time: '13:05',
            foods: [chicken, rice],
          },
        ],
      },
    });
  });

  it('reads a whole day, one entry per meal in the order written', () => {
    const meals = [
      { mealType: 'breakfast', time: '08:00', foods: [rice] },
      { mealType: 'snack', foods: [chicken] },
      { mealType: 'snack', mealName: 'Plate', foods: [chicken, rice] },
    ];

    expect(parse(dayDocument(meals))).toEqual({ ok: true, skippedFoods: 0, log: { meals } });
  });

  it('reads a version 1 file as one meal', () => {
    const result = parse({
      schema: FOOD_LOG_SCHEMA_ID,
      version: 1,
      mealType: 'lunch',
      mealName: 'Plate',
      foods: [chicken, rice],
    });

    expect(result).toEqual({
      ok: true,
      skippedFoods: 0,
      log: { meals: [{ mealType: 'lunch', mealName: 'Plate', foods: [chicken, rice] }] },
    });
  });

  it('reads a flat list of foods as one meal whatever the version says', () => {
    const flat = { schema: FOOD_LOG_SCHEMA_ID, version: FOOD_LOG_MAJOR, foods: [rice] };

    expect(parsedMeals(flat)).toEqual([{ foods: [rice] }]);
  });

  it.each([
    ['8:00', '08:00'],
    ['08:00', '08:00'],
    [' 23:59 ', '23:59'],
  ])('reads the time %s as %s', (written, stored) => {
    expect(parsedMeals(document({ time: written }))[0].time).toBe(stored);
  });

  it.each([['24:00'], ['12:60'], ['8pm'], ['8'], [800]])('ignores the time %s', (time) => {
    expect(parsedMeals(document({ time }))[0]).not.toHaveProperty('time');
  });

  it('drops a meal with nothing usable and counts what it left out', () => {
    const result = parse(
      dayDocument([
        { foods: [{ name: 'Mystery', grams: 100 }, 'not a food'] },
        { foods: [rice] },
        'not a meal',
        { mealName: 'No foods' },
      ])
    );

    expect(result).toEqual({ ok: true, skippedFoods: 4, log: { meals: [{ foods: [rice] }] } });
  });

  it('caps the number of meals and counts the foods of the extra ones', () => {
    const meals = Array.from({ length: MAX_MEALS + 2 }, () => ({ foods: [chicken, rice] }));
    const result = parse(dayDocument(meals));

    expect(result).toMatchObject({ ok: true, skippedFoods: 4 });
    expect(result.ok && result.log.meals).toHaveLength(MAX_MEALS);
  });

  it('finds the JSON inside a code fence and the prose around it', () => {
    const text = `Here is your file:\n\`\`\`json\n${JSON.stringify(document())}\n\`\`\`\nEnjoy!`;

    expect(parseFoodLogText(text)).toMatchObject({
      ok: true,
      log: { meals: [{ foods: [chicken, rice] }] },
    });
  });

  it('accepts numbers written as strings, with a decimal comma', () => {
    const result = parse(
      document({
        foods: [
          { name: 'Milk', grams: '250', calories: '122,5', protein: '8', carbs: '12', fat: 5 },
        ],
      })
    );

    expect(result).toMatchObject({
      ok: true,
      log: {
        meals: [
          { foods: [{ name: 'Milk', grams: 250, calories: 122.5, protein: 8, carbs: 12, fat: 5 }] },
        ],
      },
    });
  });

  it('rounds to one decimal and leaves optional fields out when absent', () => {
    const result = parse(
      document({
        foods: [{ name: 'Oats', grams: 40.04, calories: 151.26, protein: 5, carbs: 27, fat: 3 }],
      })
    );

    expect(result).toMatchObject({
      ok: true,
      log: { meals: [{ foods: [{ grams: 40, calories: 151.3 }] }] },
    });
    expect(result.ok && 'fiber' in result.log.meals[0].foods[0]).toBe(false);
  });

  it('leaves out a food whose numbers are missing, negative or out of range, and counts it', () => {
    const result = parse(
      document({
        foods: [
          chicken,
          { name: 'No macros', grams: 100 },
          { name: 'Negative', grams: 100, calories: -5, protein: 1, carbs: 1, fat: 1 },
          { name: 'Too heavy', grams: 99999, calories: 10, protein: 1, carbs: 1, fat: 1 },
          { name: 'Too much protein', grams: 100, calories: 10, protein: 5000, carbs: 1, fat: 1 },
          { grams: 100, calories: 10, protein: 1, carbs: 1, fat: 1 },
          'not a food',
        ],
      })
    );

    expect(result).toMatchObject({
      ok: true,
      skippedFoods: 6,
      log: { meals: [{ foods: [chicken] }] },
    });
  });

  it('keeps a food that names a foundation id and leaves the macros to Musclog', () => {
    const result = parse(
      document({ foods: [{ name: 'Banana', grams: 118, foodId: 'food-123' }, rice] })
    );

    expect(result).toMatchObject({
      ok: true,
      skippedFoods: 0,
      log: { meals: [{ foods: [{ name: 'Banana', grams: 118, foodId: 'food-123' }, rice] }] },
    });
  });

  it('drops the optional fiber when it is unusable instead of rejecting the food', () => {
    const result = parse(document({ foods: [{ ...rice, fiber: -2 }] }));

    expect(result).toMatchObject({ ok: true, skippedFoods: 0 });
    expect(result.ok && result.log.meals[0].foods[0].fiber).toBeUndefined();
  });

  it('ignores a meal type it does not know and an empty meal name', () => {
    const result = parse(document({ mealType: 'brunch', mealName: '   ' }));

    expect(result.ok && result.log).toEqual({ meals: [{ foods: [chicken, rice] }] });
  });

  it('caps the number of foods and counts the extra ones as skipped', () => {
    const foods = Array.from({ length: MAX_FOODS + 3 }, (_, index) => ({
      ...rice,
      name: `Food ${index}`,
    }));
    const result = parse(document({ foods }));

    expect(result).toMatchObject({ ok: true, skippedFoods: 3 });
    expect(result.ok && result.log.meals[0].foods).toHaveLength(MAX_FOODS);
  });

  it('trims a long meal name to the limit', () => {
    const result = parse(document({ mealName: 'x'.repeat(MEAL_NAME_MAX + 20) }));

    expect(result.ok && result.log.meals[0].mealName).toHaveLength(MEAL_NAME_MAX);
  });

  it.each([
    ['empty text', '', 'empty'],
    ['plain prose', 'Sure! Here is a nice recipe.', 'notJson'],
    ['broken JSON', '{"schema": "musclog-food-log",', 'notJson'],
  ])('refuses %s', (_label, text, error) => {
    expect(parseFoodLogText(text)).toEqual({ ok: false, error });
  });

  it('refuses a file that is not a food log, or is from a newer version', () => {
    expect(parse({ schema: 'musclog-workout-plan', version: 1, foods: [chicken] })).toEqual({
      ok: false,
      error: 'wrongSchema',
    });
    expect(parse(document({}, { version: 'one' }))).toEqual({ ok: false, error: 'invalidVersion' });
    expect(parse(document({}, { version: FOOD_LOG_MAJOR + 1 }))).toEqual({
      ok: false,
      error: 'newerVersion',
    });
  });

  it('refuses a log with no foods, or none that can be read', () => {
    expect(parse(dayDocument([]))).toEqual({ ok: false, error: 'invalidLog' });
    expect(parse(document({}, { meals: undefined }))).toEqual({ ok: false, error: 'invalidLog' });
    expect(parse(document({}, { meals: undefined, foods: [] }))).toEqual({
      ok: false,
      error: 'invalidLog',
    });
    expect(parse(document({ foods: [] }))).toEqual({ ok: false, error: 'noFoods' });
    expect(parse(document({ foods: [{ name: 'Mystery', grams: 100 }] }))).toEqual({
      ok: false,
      error: 'noFoods',
    });
  });

  it('refuses an oversized file before parsing it', () => {
    expect(parseFoodLogText('x'.repeat(MAX_FOOD_LOG_BYTES + 1))).toEqual({
      ok: false,
      error: 'tooLarge',
    });
  });
});

describe('parseFoodLogText with an open link', () => {
  const json = JSON.stringify(document());
  const link = buildOpenHttpsUrl({ kind: 'food', payload: json });

  it.each([
    ['a bare link', link],
    ['a markdown link', `[Open in Musclog](${link})`],
    [
      'a whole message with the link and the block',
      `Logged.\n[Open in Musclog](${link})\n\n\`\`\`json\n${json}\n\`\`\``,
    ],
  ])('reads %s', (_name, text) => {
    expect(parseFoodLogText(text)).toMatchObject({ ok: true, skippedFoods: 0 });
  });

  it('falls back to the JSON block when the link is damaged', () => {
    const damaged = `${OPEN_LINK_BASE_URL}#food=%7B%22broken`;
    const text = `[Open in Musclog](${damaged})\n\n\`\`\`json\n${json}\n\`\`\``;

    expect(parseFoodLogText(text)).toMatchObject({ ok: true });
  });

  it('refuses a workout link as the wrong document', () => {
    const workout = buildOpenHttpsUrl({ kind: 'workout', payload: json });
    expect(parseFoodLogText(workout)).toEqual({ ok: false, error: 'wrongSchema' });
  });

  it('applies the size cap to the decoded payload, not to the message around it', () => {
    expect(parseFoodLogText(`${'chat '.repeat(2000)}${link}`)).toMatchObject({ ok: true });

    const big = buildOpenHttpsUrl({ kind: 'food', payload: ' '.repeat(MAX_FOOD_LOG_BYTES + 1) });
    expect(parseFoodLogText(big)).toEqual({ ok: false, error: 'tooLarge' });
  });
});

describe('the document schema', () => {
  it('accepts exactly what the instructions describe', () => {
    const schema = buildFoodLogDocumentSchema({ withFoodIds: false });

    expect(
      schema.safeParse(document({ mealType: 'dinner', mealName: 'Plate', time: '20:30' })).success
    ).toBe(true);
    expect(schema.safeParse(document({ time: '8:00' })).success).toBe(false);
    expect(schema.safeParse(document({}, { foods: [rice] })).success).toBe(false);
    expect(schema.safeParse(dayDocument([])).success).toBe(false);
  });

  it('forbids stray keys and macro-less foods unless foundation ids are on offer', () => {
    const plain = buildFoodLogDocumentSchema({ withFoodIds: false });
    const withIds = buildFoodLogDocumentSchema({ withFoodIds: true });
    const matched = document({ foods: [{ name: 'Banana', grams: 118, foodId: 'food-123' }] });

    expect(plain.safeParse(document({ extra: true })).success).toBe(false);
    expect(plain.safeParse(document({}, { extra: true })).success).toBe(false);
    expect(plain.safeParse(matched).success).toBe(false);
    expect(withIds.safeParse(matched).success).toBe(true);
  });
});

describe('buildFoodLogInstructions', () => {
  const instructions = buildFoodLogInstructions({ language: 'pt-BR' });

  it('asks for the open link, its encoding rule and the JSON fallback', () => {
    expect(FOOD_LOG_INSTRUCTIONS_REVISION).toBe(3);
    expect(instructions).toContain(`[Open in Musclog](${OPEN_LINK_BASE_URL}#food=<encoded JSON>)`);
    expect(instructions).toContain('A-Z a-z 0-9 - _ . ~');
    expect(instructions).toContain("urllib.parse.quote(minified, safe='')");
    expect(instructions).toContain(String(OPEN_LINK_SUGGESTED_MAX_CHARS));
    expect(instructions).toMatch(/Paste JSON/);
    expect(instructions).not.toMatch(/import the file/);
  });

  it('names the contract, its revision, the language and the file to hand back', () => {
    expect(instructions).toContain(`schema ${FOOD_LOG_SCHEMA_ID} v${FOOD_LOG_MAJOR}`);
    expect(instructions).toContain(`instructions revision ${FOOD_LOG_INSTRUCTIONS_REVISION}`);
    expect(instructions).toContain('"pt-BR"');
    expect(instructions).toContain(FOOD_LOG_FILE_NAME);
  });

  it('states the net-carbs convention and the per-amount totals the importer relies on', () => {
    expect(instructions).toContain('NET carbohydrate');
    expect(instructions).toContain('total carbohydrate MINUS fiber');
    expect(instructions).toContain('NOT per 100 g');
    expect(instructions).toContain('2 per gram of fiber');
  });

  it('asks for a time only when the person gave one, and never for a date', () => {
    expect(instructions).toContain('set it only when the person said when they ate it');
    expect(instructions).toContain('Never include a date');
  });

  it('asks for one entry per meal and one link per day', () => {
    expect(instructions).toContain(`One entry in "meals" for each meal`);
    expect(instructions).toContain(`at most ${MAX_MEALS}`);
    expect(instructions).toContain('One link covers ONE day');
    expect(instructions).toContain('grouped by meal');
  });

  it('embeds a JSON Schema the app can read back', () => {
    const embedded = instructions.slice(
      instructions.indexOf('## JSON Schema') + '## JSON Schema'.length
    );
    const schema = JSON.parse(embedded.trim());

    expect(schema.properties.schema).toEqual({ const: FOOD_LOG_SCHEMA_ID });
    expect(schema.properties.version).toEqual({ const: FOOD_LOG_MAJOR });
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(['schema', 'version', 'meals']);
    expect(schema.properties.meals.items.required).toEqual(['foods']);
    expect(schema.properties.meals.items.properties).toHaveProperty('time');
  });

  it('offers no foundation foods, and no foodId, unless it was given a list', () => {
    expect(instructions).not.toContain('Foods Musclog already knows');
    expect(instructions).not.toContain('foodId');
    expect(buildFoodLogJsonSchema({ withFoodIds: false })).not.toHaveProperty(
      'properties.meals.items.properties.foods.items.properties.foodId'
    );
  });

  it('lists the foundation foods by id and name, and lets those foods omit their macros', () => {
    const withFoods = buildFoodLogInstructions({
      language: 'en-US',
      foundationFoods: [
        { id: 'food-1', name: 'Banana, raw' },
        { id: 'food-2', name: 'Egg, whole' },
      ],
    });

    expect(withFoods).toContain('Foods Musclog already knows');
    expect(withFoods).toContain(
      '[{"id":"food-1","name":"Banana, raw"},{"id":"food-2","name":"Egg, whole"}]'
    );
    expect(withFoods).toContain('Never invent an id');

    const schema = buildFoodLogJsonSchema({ withFoodIds: true }) as {
      properties: {
        meals: {
          items: { properties: { foods: { items: { properties: object; required: string[] } } } };
        };
      };
    };
    const food = schema.properties.meals.items.properties.foods.items;
    expect(food.properties).toHaveProperty('foodId');
    expect(food.required).toEqual(['name', 'grams']);
  });
});

describe('planning a log', () => {
  const log = (
    parse(document({ foods: [chicken, rice, { name: 'Banana', grams: 118, foodId: 'f1' }] })) as {
      ok: true;
      log: { meals: { foods: Parameters<typeof toIngredients>[0] }[] };
    }
  ).log.meals[0];

  it('shapes foods for the foundation lookup, remembering who brought their own numbers', () => {
    const ingredients = toIngredients(log.foods);

    expect(ingredients[0]).toEqual({
      name: chicken.name,
      kcal: 248,
      protein: 46,
      carbs: 0,
      fat: 5.4,
      fiber: 0,
      grams: 150,
      hasOwnMacros: true,
    });
    expect(ingredients[2]).toMatchObject({
      name: 'Banana',
      kcal: 0,
      foodId: 'f1',
      hasOwnMacros: false,
    });
  });

  it('keeps a matched food and drops one whose id vanished and who has no numbers', () => {
    const [chickenIngredient, , banana] = toIngredients(log.foods);
    const lookedUp = { ...banana, kcal: 105, carbs: 27 };
    const lost = { ...banana };
    delete lost.foodId;

    expect(partitionResolved([chickenIngredient, lookedUp])).toEqual({
      usable: [chickenIngredient, lookedUp],
      unresolved: [],
    });
    expect(partitionResolved([chickenIngredient, lost])).toEqual({
      usable: [chickenIngredient],
      unresolved: [lost],
    });
  });

  it('keeps a food with numbers of its own even when its foundation id did not resolve', () => {
    const ownNumbers = toIngredients([{ ...rice, foodId: 'gone' }]);
    delete ownNumbers[0].foodId;

    expect(partitionResolved(ownNumbers).usable).toHaveLength(1);
  });

  it('totals carbs the way the diary will show them: net carbs plus fiber, foundation foods as they are', () => {
    const own = toIngredients([{ ...rice, carbs: 50, fiber: 4 }]);
    const matched = toIngredients([
      { name: 'Banana', grams: 118, foodId: 'f1', carbs: 27, fiber: 3 },
    ]);

    expect(storedMealCarbs(own[0])).toBe(54);
    expect(storedMealCarbs(matched[0])).toBe(27);
    expect(trackedMealTotals(toTrackMealIngredients([...own, ...matched]))).toMatchObject({
      carbs: 81,
    });
  });

  it('carries the macros and the foundation id into the review ingredients', () => {
    const [banana] = toIngredients([{ name: 'Banana', grams: 118, foodId: 'f1', calories: 105 }]);

    expect(toTrackMealIngredients([banana])).toEqual([
      {
        name: 'Banana',
        kcal: 105,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        grams: 118,
        foodId: 'f1',
      },
    ]);
    expect(toTrackMealIngredients(toIngredients([rice]))[0]).not.toHaveProperty('foodId');
  });
});

describe('naming a meal from its foods', () => {
  it('keeps the name the assistant gave', () => {
    expect(mealNameFromFoods([chicken, rice], 'Plate')).toBe('Plate');
  });

  it('names several foods after themselves, and a single food nothing', () => {
    expect(mealNameFromFoods([chicken, rice])).toBe('Grilled chicken breast, White rice');
    expect(mealNameFromFoods([chicken])).toBeUndefined();
  });

  it('keeps a name built from many foods within the meal-name limit', () => {
    const foods = Array.from({ length: 12 }, (_, index) => ({
      name: `Ingredient number ${index}`,
    }));
    const name = mealNameFromFoods(foods) ?? '';

    expect(name.length).toBeLessThanOrEqual(MEAL_NAME_MAX);
    expect(name.endsWith('…')).toBe(true);
  });
});
