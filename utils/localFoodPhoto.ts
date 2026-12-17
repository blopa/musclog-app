import { median } from 'simple-statistics';

import { normalizeFoodName } from './foodName';
import { truncateCodePoints } from './truncateCodePoints';

export const MAX_IDENTIFIED_FOODS = 12;
export const MIN_IDENTIFIED_GRAMS = 5;
export const MAX_IDENTIFIED_GRAMS = 1500;
export const DEFAULT_IDENTIFIED_GRAMS = 100;
export const MAX_IDENTIFIED_NAME_CHARS = 80;
export const LOCAL_PHOTO_RETRY_TEMPERATURE = 0.3;

export type IdentifiedFood = {
  name: string;
  grams: number;
  englishName?: string;
};

export function matchNameOf(food: { name: string; englishName?: string }): string {
  return food.englishName?.trim() || food.name;
}

export function voteIdentifiedFoods(readings: IdentifiedFood[][]): IdentifiedFood[] {
  if (readings.length <= 1) {
    return readings[0] ?? [];
  }

  const order: string[] = [];
  const spelling = new Map<string, string>();
  const english = new Map<string, string>();
  const grams = new Map<string, number[]>();
  for (const reading of readings) {
    const totals = new Map<string, number>();
    for (const food of reading) {
      const key = normalizeFoodName(food.name);
      if (!key) {
        continue;
      }

      if (!spelling.has(key)) {
        spelling.set(key, food.name);
        order.push(key);
      }

      if (food.englishName && !english.has(key)) {
        english.set(key, food.englishName);
      }

      totals.set(key, (totals.get(key) ?? 0) + food.grams);
    }

    for (const [key, total] of totals) {
      grams.set(key, [...(grams.get(key) ?? []), total]);
    }
  }

  const needed = Math.ceil(readings.length / 2);
  return order.flatMap((key) => {
    const seen = grams.get(key) ?? [];
    if (seen.length < needed) {
      return [];
    }

    const englishName = english.get(key);

    return [
      {
        name: spelling.get(key) ?? key,
        grams: Math.round(median(seen)),
        ...(englishName ? { englishName } : {}),
      },
    ];
  });
}

export function mergeFoodsAcrossPhotos(
  perPhoto: readonly (readonly IdentifiedFood[])[]
): IdentifiedFood[] {
  const merged = new Map<string, IdentifiedFood>();
  for (const photo of perPhoto) {
    for (const food of photo) {
      const key = normalizeFoodName(food.name);
      if (!key) {
        continue;
      }

      const existing = merged.get(key);
      const englishName = food.englishName ?? existing?.englishName;
      if (!existing || food.grams > existing.grams) {
        merged.set(key, {
          name: food.name,
          grams: food.grams,
          ...(englishName ? { englishName } : {}),
        });
      } else if (!existing.englishName && englishName) {
        merged.set(key, { ...existing, englishName });
      }
    }
  }

  return [...merged.values()];
}

export const LOCAL_FOOD_IDENTIFY_SCHEMA = {
  type: 'object',
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      maxItems: MAX_IDENTIFIED_FOODS,
      items: {
        type: 'object',
        required: ['name', 'grams'],
        properties: {
          name: { type: 'string', maxLength: MAX_IDENTIFIED_NAME_CHARS },
          grams: { type: 'number' },
          englishName: { type: 'string', maxLength: MAX_IDENTIFIED_NAME_CHARS },
        },
      },
    },
  },
} as const;

export function localFoodIdentifyPrompt(): string {
  return [
    'You look at one photo of a meal and list each distinct food or drink you can see.',
    // No example foods here: a 450M model copies them. With "grilled chicken breast", "white rice"
    // and "orange juice" as examples it answered with them on 8 of 10 Nutrition5k plates, most of
    // which held neither (docs/ON_DEVICE_AI_PLAN.md, P7 notes).
    'Name each item with a short, common food name in English. One item per food; do not group a plate into one item.',
    'Leave "englishName" out unless "name" is not in English; then give the plain English food name there.',
    `For each item give "grams": your best guess of its weight on the plate, a whole number between ${MIN_IDENTIFIED_GRAMS} and ${MAX_IDENTIFIED_GRAMS}.`,
    'Never give calories or nutrients. If you cannot see any food, return an empty list.',
    'Reply with JSON only.',
  ].join('\n');
}

const clampGrams = (value: unknown): number => {
  const grams =
    typeof value === 'number' && Number.isFinite(value) ? value : DEFAULT_IDENTIFIED_GRAMS;

  return Math.min(MAX_IDENTIFIED_GRAMS, Math.max(MIN_IDENTIFIED_GRAMS, Math.round(grams)));
};

export function parseIdentifiedFoods(value: unknown): IdentifiedFood[] {
  const items =
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { items?: unknown }).items)
      ? ((value as { items: unknown[] }).items as unknown[])
      : [];
  const byName = new Map<string, IdentifiedFood>();

  for (const entry of items) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }

    const rawName = (entry as { name?: unknown }).name;
    const name =
      typeof rawName === 'string'
        ? truncateCodePoints(rawName.trim().replace(/\s+/g, ' '), MAX_IDENTIFIED_NAME_CHARS)
        : '';
    if (!name) {
      continue;
    }

    const grams = clampGrams((entry as { grams?: unknown }).grams);
    const rawEnglish = (entry as { englishName?: unknown }).englishName;
    const read =
      typeof rawEnglish === 'string'
        ? truncateCodePoints(rawEnglish.trim().replace(/\s+/g, ' '), MAX_IDENTIFIED_NAME_CHARS)
        : '';
    const key = normalizeFoodName(name);
    const existing = byName.get(key);
    const englishName =
      existing?.englishName ?? (read && normalizeFoodName(read) !== key ? read : undefined);
    byName.set(key, {
      name: existing?.name ?? name,
      grams: existing ? Math.min(MAX_IDENTIFIED_GRAMS, existing.grams + grams) : grams,
      ...(englishName ? { englishName } : {}),
    });
    if (byName.size >= MAX_IDENTIFIED_FOODS) {
      break;
    }
  }

  return [...byName.values()];
}

export type FoodCandidate = {
  id: string;
  name: string;
  description?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'with',
  'without',
  'of',
  'in',
  'on',
  'raw',
  'cooked',
  'fresh',
  'plain',
  'whole',
  'grilled',
  'fried',
  'baked',
  'boiled',
  'roasted',
  'steamed',
  'slice',
  'slices',
  'piece',
  'pieces',
  'small',
  'large',
  'half',
  'some',
  'side',
]);

export function tokenize(text: string): string[] {
  return normalizeFoodName(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    .map((word) =>
      word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word
    );
}

export function searchTermsFor(name: string): string[] {
  return [...new Set(tokenize(name))].sort((a, b) => b.length - a.length).slice(0, 3);
}

/**
 * The word `searchTermsFor(name)` searches first, in every spelling a stored food may use: folded
 * (as `tokenize` writes it) and with the accents `name` was written with. One entry when they are
 * the same, none when the name has no searchable word. The database search does not fold accents,
 * so both are asked for; a stored name with accents looked up WITHOUT them is still not found.
 */
export function searchSpellingsFor(name: string): string[] {
  const first = searchTermsFor(name)[0];
  if (first === undefined) {
    return [];
  }

  const word = name
    .toLowerCase()
    .split(/[^a-z0-9À-ɏ]+/)
    .find((candidate) => tokenize(candidate)[0] === first);
  if (word === undefined) {
    return [first];
  }

  const accented =
    word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

  return [...new Set([first, accented])];
}

type CandidateScore = { covered: number; extra: number };

function scoreWords(wanted: ReadonlySet<string>, text: string): CandidateScore {
  const have = new Set(tokenize(text));
  const covered = [...wanted].filter((word) => have.has(word)).length;

  return { covered, extra: have.size - covered };
}

function scoreCandidate(wanted: ReadonlySet<string>, candidate: FoodCandidate): CandidateScore {
  const byName = scoreWords(wanted, candidate.name);
  if (!candidate.description) {
    return byName;
  }

  const byDescription = scoreWords(wanted, candidate.description);
  const descriptionFitsBetter =
    byDescription.covered > byName.covered ||
    (byDescription.covered === byName.covered && byDescription.extra < byName.extra);

  return descriptionFitsBetter ? byDescription : byName;
}

function bestFoodMatches(name: string, candidates: readonly FoodCandidate[]): FoodCandidate[] {
  const wanted = new Set(tokenize(name));
  if (wanted.size === 0) {
    return [];
  }

  const scored = candidates
    .map((candidate) => ({ candidate, ...scoreCandidate(wanted, candidate) }))
    .filter((entry) => entry.covered === wanted.size);
  const fewestExtra = Math.min(...scored.map((entry) => entry.extra));

  return scored.filter((entry) => entry.extra === fewestExtra).map((entry) => entry.candidate);
}

function shareOneName(candidates: readonly FoodCandidate[]): boolean {
  const names = new Set(
    candidates.map((candidate) => [...new Set(tokenize(candidate.name))].sort().join(' '))
  );

  return names.size === 1 && !names.has('');
}

export type FoodMatchDecision = { match: FoodCandidate | null; tied: FoodCandidate[] };

export function decideFoodMatch(
  name: string,
  candidates: readonly FoodCandidate[]
): FoodMatchDecision {
  const best = bestFoodMatches(name, candidates);
  if (best.length === 1) {
    return { match: best[0], tied: [] };
  }

  return { match: null, tied: shareOneName(best) ? best : [] };
}

export function photoMealName(names: readonly string[]): string | undefined {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  if (unique.length === 0) {
    return undefined;
  }

  const joined = unique.join(', ');
  const name =
    Array.from(joined).length <= MAX_IDENTIFIED_NAME_CHARS
      ? joined
      : `${truncateCodePoints(joined, MAX_IDENTIFIED_NAME_CHARS).replace(/[,\s]+(?:[^\s,]\S*)?$/, '')}…`;

  const [first = '', ...rest] = Array.from(name);
  return first.toUpperCase() + rest.join('');
}
