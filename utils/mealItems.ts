import type { TrackedMeal } from '@/utils/coachNutritionTypes';

import { alignEstimates, normalizeFoodName } from './foodName';
import { isRecord } from './isRecord';
import { nutritionRules } from './rules/nutrition';
import { truncateCodePoints } from './truncateCodePoints';

const MEAL_ITEM_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const MIN_STEM_LENGTH = 3;
const SEARCH_ENDINGS = [/ies$/, /es$/, /s$/, /y$/];

export type ListedItem = {
  name: string;
  englishName?: string;
  phrase: string;
  grams?: number;
  mealType: TrackedMeal['mealType'];
};

export type SavedCandidate = { id: string; favorite: boolean } & (
  { kind: 'meal'; name: string } | { kind: 'food'; names: readonly string[] }
);

export const candidateNames = (candidate: SavedCandidate): readonly string[] =>
  candidate.kind === 'meal' ? [candidate.name] : candidate.names;

const text = (value: unknown, limit: number): string =>
  typeof value === 'string' ? truncateCodePoints(value.replace(/\s+/g, ' ').trim(), limit) : '';

const isMealType = (value: unknown): value is TrackedMeal['mealType'] =>
  MEAL_ITEM_TYPES.some((type) => type === value);

export function readListedItems(
  raw: unknown,
  { maxItems, fallbackMealType }: { maxItems: number; fallbackMealType: TrackedMeal['mealType'] }
): ListedItem[] | null {
  const entries = isRecord(raw) && Array.isArray(raw.items) ? raw.items : [];
  if (entries.length === 0 || entries.length > maxItems) {
    return null;
  }

  const items = entries.map((entry: unknown): ListedItem | null => {
    if (!isRecord(entry)) {
      return null;
    }

    const name = text(entry.name, nutritionRules.savedItems.maxNameChars);
    if (!name) {
      return null;
    }

    const englishName = text(entry.englishName, nutritionRules.savedItems.maxNameChars);
    const grams =
      typeof entry.grams === 'number' &&
      entry.grams > 0 &&
      entry.grams <= nutritionRules.savedItems.maxGrams
        ? entry.grams
        : undefined;

    return {
      name,
      ...(englishName ? { englishName } : {}),
      phrase: text(entry.phrase, nutritionRules.savedItems.maxPhraseChars) || name,
      ...(grams === undefined ? {} : { grams }),
      mealType: isMealType(entry.mealType) ? entry.mealType : fallbackMealType,
    };
  });

  return items.every((item): item is ListedItem => item !== null) ? items : null;
}

const itemKeys = ({ name, englishName }: Pick<ListedItem, 'name' | 'englishName'>): string[] => [
  ...new Set([name, englishName ?? ''].map(normalizeFoodName).filter(Boolean)),
];

const dishWords = (item: Pick<ListedItem, 'name' | 'englishName'>): string[][] =>
  itemKeys(item)
    .map(wordsOf)
    .filter((words) => words.length > 0);

function englishPluralForms(word: string): string[] {
  const stems = [word.replace(/s$/, ''), word.replace(/es$/, ''), word.replace(/ies$/, 'y')];

  return [word, ...stems.filter((stem) => stem.length >= MIN_STEM_LENGTH)];
}

function isSameWord(first: string, second: string): boolean {
  const forms = englishPluralForms(second);

  return englishPluralForms(first).some((form) => forms.includes(form));
}

export function exactMatches(
  item: Pick<ListedItem, 'name' | 'englishName'>,
  candidates: readonly SavedCandidate[]
): SavedCandidate[] {
  const wanted = dishWords(item);
  const exact = candidates.filter((candidate) =>
    candidateNames(candidate).some((name) => {
      const have = wordsOf(name);

      return wanted.some(
        (words) =>
          words.length === have.length &&
          words.every((word, index) => isSameWord(word, have[index]))
      );
    })
  );
  const meals = exact.filter((candidate) => candidate.kind === 'meal');

  return meals.length > 0 ? meals : exact;
}

export function pickTiedCandidate(
  tied: readonly SavedCandidate[],
  lastLoggedAt: ReadonlyMap<string, number>
): SavedCandidate | undefined {
  return [...tied].sort(
    (a, b) =>
      Number(b.favorite) - Number(a.favorite) ||
      (lastLoggedAt.get(b.id) ?? 0) - (lastLoggedAt.get(a.id) ?? 0) ||
      a.id.localeCompare(b.id)
  )[0];
}

// Listed by hand: Hermes has no Unicode property escapes elsewhere in the app, so no `\p{P}`.
const WORD_BREAKS = /[\s!-/:-@[-`{-~¡¿«»“”‘’‚„–—…·]+/;

export function wordsOf(name: string): string[] {
  return normalizeFoodName(name).split(WORD_BREAKS).filter(Boolean);
}

const searchStem = (word: string): string =>
  SEARCH_ENDINGS.map((ending) => word.replace(ending, '')).find(
    (stem) => stem !== word && stem.length >= MIN_STEM_LENGTH
  ) ?? word;

// SQLite LIKE folds neither accents nor the case of letters outside a-z.
export function wordSpellings(name: string, folded: string): string[] {
  const written = name
    .toLowerCase()
    .split(WORD_BREAKS)
    .find((word) => normalizeFoodName(word) === folded);

  return [...new Set([folded, written ?? folded].map(searchStem))].flatMap((word) => [
    word,
    word.charAt(0).toUpperCase() + word.slice(1),
  ]);
}

export function partialMatches(
  items: readonly Pick<ListedItem, 'name' | 'englishName'>[],
  candidates: readonly SavedCandidate[]
): SavedCandidate[] {
  const wanted = items.flatMap(dishWords);

  return candidates.filter(
    (candidate) =>
      (candidate.kind === 'meal' || candidate.favorite) &&
      candidateNames(candidate).some((name) => {
        const have = wordsOf(name);

        return wanted.some((words) =>
          words.every((word) => have.some((other) => isSameWord(word, other)))
        );
      })
  );
}

export type CandidateList = { listing: string; byRef: ReadonlyMap<number, SavedCandidate> };

const candidateKey = ({ kind, id }: SavedCandidate): string => `${kind}:${id}`;

export function buildCandidateList(
  candidates: readonly SavedCandidate[],
  maxCandidates: number,
  likely: readonly SavedCandidate[] = []
): CandidateList {
  const likelyKeys = new Set(likely.map(candidateKey));
  const unique = new Map([...candidates, ...likely].map((entry) => [candidateKey(entry), entry]));
  const listed = [...unique.values()]
    .map((candidate) => ({
      candidate,
      label: truncateCodePoints(
        (candidateNames(candidate)[0] ?? '').replace(/[|`\s]+/g, ' ').trim(),
        nutritionRules.savedItems.maxNameChars
      ),
    }))
    .filter(({ label }) => label !== '')
    .sort(
      (a, b) =>
        Number(likelyKeys.has(candidateKey(b.candidate))) -
          Number(likelyKeys.has(candidateKey(a.candidate))) ||
        Number(b.candidate.kind === 'meal') - Number(a.candidate.kind === 'meal') ||
        a.label.localeCompare(b.label) ||
        a.candidate.id.localeCompare(b.candidate.id)
    )
    .slice(0, maxCandidates);

  return {
    listing: listed.map(({ label }, index) => `${index + 1}|${label}`).join('\n'),
    byRef: new Map(listed.map(({ candidate }, index) => [index + 1, candidate])),
  };
}

export function readMatchReply(
  raw: unknown,
  itemCount: number,
  byRef: ReadonlyMap<number, SavedCandidate>
): Map<number, SavedCandidate> {
  const matches = new Map<number, SavedCandidate>();
  const entries = isRecord(raw) && Array.isArray(raw.matches) ? raw.matches : [];
  for (const entry of entries) {
    if (!isRecord(entry)) {
      continue;
    }

    const position = Number(entry.item) - 1;
    const candidate = byRef.get(Number(entry.ref));
    if (
      candidate &&
      Number.isInteger(position) &&
      position >= 0 &&
      position < itemCount &&
      !matches.has(position)
    ) {
      matches.set(position, candidate);
    }
  }

  return matches;
}

export type NumberedItem = ListedItem & { index: number };

export const mealItemTag = (item: Pick<NumberedItem, 'index' | 'name'>, said: boolean) => ({
  index: item.index,
  name: item.name,
  said,
});

export function tagEstimatedMeals(
  meals: readonly TrackedMeal[],
  items: readonly NumberedItem[],
  { saidAll, spareIndex }: { saidAll: boolean; spareIndex: number }
): TrackedMeal[] {
  const answers = alignEstimates(
    items,
    meals.map((meal, position) => ({ name: meal.mealName ?? '', position }))
  );

  const itemByPosition = new Map(
    answers.flatMap((answer, index) => (answer ? ([[answer.position, items[index]]] as const) : []))
  );

  const unanswered = items.filter((_, index) => !answers[index]);
  const isOneForAll = meals.length - itemByPosition.size === 1 && unanswered.length > 0;
  const namesOf = (dishes: readonly NumberedItem[]) => dishes.map((dish) => dish.name).join(', ');
  const spareDish = (meal: TrackedMeal, position: number) => ({
    index: spareIndex + position,
    name:
      (isOneForAll ? '' : meal.mealName?.trim()) ||
      namesOf(unanswered.length > 0 ? unanswered : items),
    mealType: isOneForAll ? unanswered[0].mealType : meal.mealType,
    phrase: '',
  });

  return meals.map((meal, position) => {
    const dish: NumberedItem = itemByPosition.get(position) ?? spareDish(meal, position);
    const item = mealItemTag(dish, saidAll || dish.grams !== undefined);

    return {
      ...meal,
      mealType: dish.mealType,
      mealName: dish.name,
      ingredients: meal.ingredients.map((row) => ({ ...row, item })),
    };
  });
}
