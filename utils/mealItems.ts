import type { TrackedMeal } from './coachAI';
import { alignEstimates, normalizeFoodName } from './foodName';
import { isRecord } from './isRecord';
import { truncateCodePoints } from './truncateCodePoints';

const MEAL_ITEM_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const MAX_ITEM_NAME_CHARS = 80;
const MAX_ITEM_PHRASE_CHARS = 200;
const MAX_ITEM_GRAMS = 5000;

export type ListedItem = {
  name: string;
  englishName?: string;
  phrase: string;
  grams?: number;
  mealType: TrackedMeal['mealType'];
};

export type SavedCandidate = {
  kind: 'meal' | 'food';
  id: string;
  names: readonly string[];
  favorite: boolean;
};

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

    const name = text(entry.name, MAX_ITEM_NAME_CHARS);
    if (!name) {
      return null;
    }

    const englishName = text(entry.englishName, MAX_ITEM_NAME_CHARS);
    const grams =
      typeof entry.grams === 'number' && entry.grams > 0 && entry.grams <= MAX_ITEM_GRAMS
        ? entry.grams
        : undefined;

    return {
      name,
      ...(englishName ? { englishName } : {}),
      phrase: text(entry.phrase, MAX_ITEM_PHRASE_CHARS) || name,
      ...(grams === undefined ? {} : { grams }),
      mealType: isMealType(entry.mealType) ? entry.mealType : fallbackMealType,
    };
  });

  return items.every((item): item is ListedItem => item !== null) ? items : null;
}

const itemKeys = ({ name, englishName }: Pick<ListedItem, 'name' | 'englishName'>): string[] => [
  ...new Set([name, englishName ?? ''].map(normalizeFoodName).filter(Boolean)),
];

export function exactMatches(
  item: Pick<ListedItem, 'name' | 'englishName'>,
  candidates: readonly SavedCandidate[]
): SavedCandidate[] {
  const keys = new Set(itemKeys(item));
  const exact = candidates.filter((candidate) =>
    candidate.names.some((name) => keys.has(normalizeFoodName(name)))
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

// SQLite LIKE folds neither accents nor the case of letters outside a-z.
export function wordSpellings(name: string, folded: string): string[] {
  const written = name
    .toLowerCase()
    .split(WORD_BREAKS)
    .find((word) => normalizeFoodName(word) === folded);

  return [...new Set([folded, written ?? folded])].flatMap((word) => [
    word,
    word.charAt(0).toUpperCase() + word.slice(1),
  ]);
}

export function containingMatch(
  item: Pick<ListedItem, 'name' | 'englishName'>,
  candidates: readonly SavedCandidate[]
): SavedCandidate | undefined {
  const wanted = itemKeys(item)
    .map(wordsOf)
    .filter((words) => words.length > 0);
  const found = candidates.filter(
    (candidate) =>
      (candidate.kind === 'meal' || candidate.favorite) &&
      candidate.names.some((name) => {
        const have = new Set(wordsOf(name));

        return wanted.some((words) => words.every((word) => have.has(word)));
      })
  );

  return found.length === 1 ? found[0] : undefined;
}

export type CandidateList = { listing: string; byRef: ReadonlyMap<number, SavedCandidate> };

export function buildCandidateList(
  candidates: readonly SavedCandidate[],
  maxCandidates: number
): CandidateList {
  const listed = candidates
    .map((candidate) => ({
      candidate,
      label: truncateCodePoints(
        (candidate.names[0] ?? '').replace(/[|`\s]+/g, ' ').trim(),
        MAX_ITEM_NAME_CHARS
      ),
    }))
    .filter(({ label }) => label !== '')
    .sort(
      (a, b) =>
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

export const mealItemTag = (item: NumberedItem, said: boolean) => ({
  index: item.index,
  name: item.name,
  said,
});

export function tagEstimatedMeals(
  meals: readonly TrackedMeal[],
  items: readonly NumberedItem[],
  { saidAll }: { saidAll: boolean }
): TrackedMeal[] {
  const answers = alignEstimates(
    items,
    meals.map((meal, position) => ({ name: meal.mealName ?? '', position }))
  );
  const itemByPosition = new Map(
    answers.flatMap((answer, index) => (answer ? ([[answer.position, items[index]]] as const) : []))
  );

  return meals.map((meal, position) => {
    const item = itemByPosition.get(position);
    if (!item) {
      return meal;
    }

    const tag = mealItemTag(item, saidAll || item.grams !== undefined);

    return {
      ...meal,
      mealType: item.mealType,
      mealName: item.name,
      ingredients: meal.ingredients.map((ingredient) => ({ ...ingredient, item: tag })),
    };
  });
}
