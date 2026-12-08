import { Buffer } from 'buffer';

import { gzipChunked } from '@/utils/optical/gzip';
import { parseOpenLink } from '@/utils/openLink';
import {
  buildShareLinkUrl,
  compactShareEnvelope,
  decodeShareLinkPayload,
  encodeShareLinkPayload,
  MAX_SHARE_LINK_JSON_BYTES,
  readShareLinkPayload,
  SHARE_LINK_PAYLOAD_PREFIX,
} from '@/utils/share/shareLink';
import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type NutritionDayShareEnvelope,
} from '@/utils/share/shareEnvelope';
import { planShareImport } from '@/utils/share/shareImportPlan';
import { MEAL_SHARE_SPEC } from '@/utils/share/shareKinds';

const CREATED_AT = 1_754_000_000_000;
const UPDATED_AT = 1_754_000_500_000;
const NOW_MS = 1_900_000_000_000;

const mealShare = (): MealShareEnvelope => ({
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: CREATED_AT,
  kind: 'meal',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [{ created_at: CREATED_AT, id: 'food-1', name: 'Rice', updated_at: UPDATED_AT }],
    meal_food_portions: [],
    meal_foods: [
      {
        amount: 100,
        created_at: CREATED_AT,
        food_id: 'food-1',
        id: 'meal-food-1',
        meal_id: 'meal-1',
        updated_at: UPDATED_AT,
      },
    ],
    meals: [{ created_at: CREATED_AT, id: 'meal-1', name: 'Rice bowl', updated_at: UPDATED_AT }],
  },
  rootId: 'meal-1',
  rootTable: 'meals',
  summary: {
    hasImage: false,
    ingredients: [{ amount: 100, calories: 130, name: 'Rice', unit: 'g' }],
    name: 'Rice bowl',
    nutritionBasis: 'per_recipe',
    totals: { calories: 130, carbs: 28, fat: 0.3, fiber: 0.4, protein: 2.7 },
  },
});

const foodShare = (): FoodShareEnvelope => ({
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: CREATED_AT,
  kind: 'food',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [{ created_at: CREATED_AT, id: 'food-1', name: 'Whey', updated_at: UPDATED_AT }],
  },
  rootId: 'food-1',
  rootTable: 'foods',
  summary: {
    hasImage: false,
    name: 'Whey',
    nutrients: { calories: 380, carbs: 6, fat: 7, fiber: 0, protein: 76 },
    nutritionBasis: 'per_100g',
    portions: [],
  },
});

const dayShare = (): NutritionDayShareEnvelope => ({
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: CREATED_AT,
  kind: 'nutritionDay',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [{ id: 'food-1', name: 'Rice' }],
    nutrition_logs: [
      {
        amount: 150,
        date: CREATED_AT,
        food_id: 'food-1',
        id: 'log-1',
        timezone: '+02:00',
        type: 'lunch',
      },
    ],
  },
  summary: {
    dayKey: '2026-08-14',
    entries: [{ amount: 150, calories: 195, mealType: 'lunch', name: 'Rice', unit: 'g' }],
    totals: { calories: 195, carbs: 42, fat: 0.5, fiber: 0.6, protein: 4 },
  },
});

const INGREDIENT_NAMES = [
  'Basmati rice',
  'Chicken breast',
  'Black beans',
  'Red bell pepper',
  'Red onion',
  'Greek yogurt',
  'Extra virgin olive oil',
  'Cherry tomatoes',
  'Baby spinach',
  'Feta cheese',
  'Lemon juice',
  'Sea salt',
];

function realisticMealShare(): MealShareEnvelope {
  const foods = INGREDIENT_NAMES.map((name, index) => ({
    barcode: `80${String(1_000_000_000 + index * 7919)}`,
    brand: index % 2 === 0 ? 'Generic' : 'Market Own',
    calories: 90 + index * 11.3,
    carbs: 12.4 + index * 1.7,
    created_at: CREATED_AT + index,
    fat: 1.2 + index * 0.9,
    fiber: 0.8 + index * 0.3,
    id: `food-${index}`,
    name,
    nutrition_basis: 'per_100g',
    micros_json: JSON.stringify({
      saturatedFat: 0.2 + index * 0.1,
      sodium: 5 + index * 13,
      sugars: 0.6 + index * 0.4,
    }),
    protein: 3.1 + index * 2.2,
    source: 'openfoodfacts',
    updated_at: UPDATED_AT + index,
  }));
  const mealFoods = INGREDIENT_NAMES.map((_, index) => ({
    amount: 40 + index * 15,
    created_at: CREATED_AT + index,
    food_id: `food-${index}`,
    id: `meal-food-${index}`,
    meal_id: 'meal-1',
    updated_at: UPDATED_AT + index,
  }));
  const foodPortions = [
    {
      gram_weight: 150,
      created_at: CREATED_AT,
      id: 'portion-1',
      name: 'Cup',
      updated_at: UPDATED_AT,
    },
    {
      gram_weight: 30,
      created_at: CREATED_AT,
      id: 'portion-2',
      name: 'Tbsp',
      updated_at: UPDATED_AT,
    },
    {
      gram_weight: 60,
      created_at: CREATED_AT,
      id: 'portion-3',
      name: 'Handful',
      updated_at: UPDATED_AT,
    },
  ];
  const ingredients = INGREDIENT_NAMES.map((name, index) => ({
    amount: 40 + index * 15,
    calories: 90 + index * 11,
    name,
    unit: 'g' as const,
  }));

  return {
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    createdAtMs: CREATED_AT,
    kind: 'meal',
    kindVersion: 1,
    records: {
      food_food_portions: [
        { food_id: 'food-0', food_portion_id: 'portion-1', id: 'link-1', is_default: true },
      ],
      food_portions: foodPortions,
      foods,
      meal_food_portions: [],
      meal_foods: mealFoods,
      meals: [
        { created_at: CREATED_AT, id: 'meal-1', name: 'Garden grain bowl', updated_at: UPDATED_AT },
      ],
    },
    rootId: 'meal-1',
    rootTable: 'meals',
    summary: {
      hasImage: false,
      ingredients,
      name: 'Garden grain bowl',
      nutritionBasis: 'per_recipe',
      totals: { calories: 1200, carbs: 150, fat: 40, fiber: 18, protein: 60 },
    },
  };
}

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

describe('share link payload encoding', () => {
  it('round-trips JSON with unicode through encode and decode', async () => {
    const json = JSON.stringify({
      name: 'Açaí bowl ✓ 🥦',
      ru: 'Овсянка с ягодами',
      nested: ['ü', '𝔘'],
    });

    const payload = await encodeShareLinkPayload(json);

    expect(payload.startsWith(SHARE_LINK_PAYLOAD_PREFIX)).toBe(true);
    expect(payload.slice(SHARE_LINK_PAYLOAD_PREFIX.length)).toMatch(/^[A-Za-z0-9_-]+$/);
    await expect(decodeShareLinkPayload(payload)).resolves.toBe(json);
  });

  it('returns plain JSON text unchanged, ignoring surrounding whitespace', async () => {
    const json = '{"kind":"food","rootId":"food-1"}';

    await expect(decodeShareLinkPayload(json)).resolves.toBe(json);
    await expect(decodeShareLinkPayload(`   ${json}\n`)).resolves.toBe(json);
  });

  it('rejects a body with a character outside base64url as malformed', async () => {
    await expect(decodeShareLinkPayload('z1.ab$c')).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects a body whose length leaves a single dangling character as malformed', async () => {
    await expect(decodeShareLinkPayload('z1.abcde')).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects a truncated valid payload as malformed', async () => {
    const payload = await encodeShareLinkPayload(JSON.stringify(mealShare()));
    const half = payload.slice(0, Math.floor(payload.length / 2));

    await expect(decodeShareLinkPayload(half)).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects random base64url bytes that are not gzip as malformed', async () => {
    const bytes = new Uint8Array(96).map((_, index) => (index * 37 + 11) % 256);

    await expect(
      decodeShareLinkPayload(`${SHARE_LINK_PAYLOAD_PREFIX}${base64Url(bytes)}`)
    ).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects text that is neither JSON nor z-prefixed as malformed', async () => {
    await expect(decodeShareLinkPayload('hello')).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects a later payload format as unsupported-envelope', async () => {
    await expect(decodeShareLinkPayload('z2.abc')).rejects.toMatchObject({
      code: 'unsupported-envelope',
    });
    await expect(decodeShareLinkPayload('z9.whatever')).rejects.toMatchObject({
      code: 'unsupported-envelope',
    });
  });

  it('rejects a gzip payload that inflates past the limit as too-large', async () => {
    const inflated = new Uint8Array(MAX_SHARE_LINK_JSON_BYTES + 1024);
    const compressed = await gzipChunked(inflated, { level: 9 });
    const payload = `${SHARE_LINK_PAYLOAD_PREFIX}${base64Url(compressed)}`;

    await expect(decodeShareLinkPayload(payload)).rejects.toMatchObject({ code: 'too-large' });
  });
});

describe('compactShareEnvelope', () => {
  it('removes created_at and updated_at from every row and keeps other columns', () => {
    const compacted = compactShareEnvelope(mealShare());

    for (const rows of Object.values(compacted.records)) {
      for (const row of rows as Record<string, unknown>[]) {
        expect(Object.hasOwn(row, 'created_at')).toBe(false);
        expect(Object.hasOwn(row, 'updated_at')).toBe(false);
      }
    }
    expect(compacted.records.foods).toEqual([{ id: 'food-1', name: 'Rice' }]);
    expect(compacted.records.meal_foods).toEqual([
      { amount: 100, food_id: 'food-1', id: 'meal-food-1', meal_id: 'meal-1' },
    ]);
    expect(compacted.summary).toEqual(mealShare().summary);
  });

  it('does not mutate its input', () => {
    const share = mealShare();
    const snapshot = JSON.stringify(share);

    compactShareEnvelope(share);

    expect(JSON.stringify(share)).toBe(snapshot);
  });

  it('keeps a compacted envelope parseable through readShareLinkPayload', async () => {
    const compacted = compactShareEnvelope(mealShare());
    const payload = await encodeShareLinkPayload(JSON.stringify(compacted));

    await expect(readShareLinkPayload(payload)).resolves.toEqual(compacted);
  });

  it('loses nothing on import: planned rows carry the import time as created_at and updated_at', () => {
    const compacted = compactShareEnvelope(mealShare());

    const plan = planShareImport(MEAL_SHARE_SPEC, compacted.records, { nowMs: NOW_MS });

    expect(plan.creates.length).toBeGreaterThan(0);
    for (const planned of plan.creates) {
      expect(planned.row.created_at).toBe(NOW_MS);
      expect(planned.row.updated_at).toBe(NOW_MS);
    }
  });
});

describe('buildShareLinkUrl', () => {
  it('builds an open link whose payload reads back to the compacted envelope', async () => {
    const share = mealShare();

    const url = await buildShareLinkUrl(share);
    const parsed = parseOpenLink(url);

    expect(parsed.matches).toBe(true);
    if (!parsed.matches || parsed.link === null) {
      throw new Error('Expected an open link with a payload');
    }
    expect(parsed.link.kind).toBe('share');
    expect(parsed.link.payload.startsWith(SHARE_LINK_PAYLOAD_PREFIX)).toBe(true);
    await expect(readShareLinkPayload(parsed.link.payload)).resolves.toEqual(
      compactShareEnvelope(share)
    );
  });

  it('keeps a realistic twelve-ingredient meal link under 3000 characters', async () => {
    const url = await buildShareLinkUrl(realisticMealShare());

    expect(url.length).toBeLessThan(3000);
  });

  it('reads a nutritionDay envelope payload without refusing it', async () => {
    const payload = await encodeShareLinkPayload(JSON.stringify(dayShare()));

    const envelope = await readShareLinkPayload(payload);

    expect(envelope.kind).toBe('nutritionDay');
  });
});
