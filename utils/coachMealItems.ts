import {
  favoriteCandidates,
  findSavedMatches,
  loadSavedLibrary,
  partialCandidates,
  type SavedLibrary,
  savedRow,
} from '@/services/savedItemMatch';

import { reportAiEvent } from './aiTelemetry';
import {
  type CoachAIConfig,
  mealSchemaDialect,
  schemaOfFunction,
  type TrackedMeal,
  type TrackMealIngredient,
  type TrackMealResponse,
} from './coachAI';
import { bestEffort, generateMealStructured, reportMealProgress } from './coachMealSteps';
import { normalizeFoodName } from './foodName';
import type { IdentifiedFood } from './localFoodPhoto';
import type { MealEstimateProgressListener } from './mealEstimateProgress';
import type { MealImage } from './mealImages';
import {
  getDishScopeNote,
  getMealItemListFunctions,
  getMealItemListPrompt,
  getSavedItemMatchFunctions,
  getSavedItemMatchPrompt,
} from './mealItemPrompts';
import {
  buildCandidateList,
  mealItemTag,
  type NumberedItem,
  readListedItems,
  readMatchReply,
  type SavedCandidate,
  tagEstimatedMeals,
} from './mealItems';
import { mealTypeForHour } from './mealTypeForHour';
import { withCustomPrompts } from './prompts';
import { providerPolicyFor } from './providerPolicy';
import { nutritionRules } from './rules/nutrition';

type SavedPlan = {
  items: NumberedItem[];
  rows: ReadonlyMap<number, TrackMealIngredient>;
};

type MealInput = { text: string; images: readonly MealImage[] };

async function listMealItems(
  config: CoachAIConfig,
  { text, images }: MealInput
): Promise<NumberedItem[] | null> {
  const photos = images.length > 0;
  const { maxItems } = nutritionRules.savedItems;
  const systemPrompt = await withCustomPrompts(
    getMealItemListPrompt({ language: config.language, photos, maxItems })
  );

  const raw = await generateMealStructured<unknown>(config, {
    systemPrompt,
    text,
    images,
    schema: schemaOfFunction(getMealItemListFunctions(mealSchemaDialect(config), { photos })),
    schemaName: 'listMealItems',
  });

  const items = readListedItems(raw, {
    maxItems,
    fallbackMealType: mealTypeForHour(new Date().getHours()),
  });

  if (raw != null && !items) {
    reportAiEvent('ai-meal-items-unusable', {
      provider: config.provider,
      operation: 'listMealItems',
    });
  }

  return items?.map((item, index) => ({ ...item, index })) ?? null;
}

async function matchByModel(
  config: CoachAIConfig,
  dishes: readonly NumberedItem[],
  library: SavedLibrary
): Promise<Map<number, SavedCandidate>> {
  const list = buildCandidateList(
    favoriteCandidates(library),
    nutritionRules.savedItems.maxCandidates,
    partialCandidates(dishes, library)
  );

  if (dishes.length === 0 || list.byRef.size === 0) {
    return new Map();
  }

  const systemPrompt = await withCustomPrompts(
    getSavedItemMatchPrompt(
      dishes.map((dish) => dish.name),
      list.listing
    )
  );

  const raw = await generateMealStructured<unknown>(config, {
    systemPrompt,
    text: 'Match the dishes.',
    images: [],
    schema: schemaOfFunction(getSavedItemMatchFunctions()),
    schemaName: 'matchSavedItems',
  });
  const byPosition = readMatchReply(raw, dishes.length, list.byRef);

  return new Map([...byPosition].map(([position, found]) => [dishes[position].index, found]));
}

async function planSavedItems(
  config: CoachAIConfig,
  input: MealInput,
  onProgress?: MealEstimateProgressListener
): Promise<SavedPlan | null> {
  const library = await loadSavedLibrary();
  if (!library) {
    return null;
  }

  reportMealProgress(onProgress, { step: 'listing' });
  const items = await listMealItems(config, input);
  if (!items) {
    return null;
  }

  const photos = input.images.length > 0;
  reportMealProgress(onProgress, { step: 'matching' });
  const byCode = await findSavedMatches(items, library);
  const byModel = await bestEffort(
    'coachAI.matchSavedItemsByModel',
    () =>
      matchByModel(
        config,
        items.filter((_, index) => !byCode[index]),
        library
      ),
    () => new Map<number, SavedCandidate>()
  );

  const rows = new Map<number, TrackMealIngredient>();
  for (const item of items) {
    const candidate = byCode[item.index] ?? byModel.get(item.index);
    const row = candidate
      ? await savedRow(candidate, item.grams, mealItemTag(item, photos || item.grams !== undefined))
      : null;
    if (row) {
      rows.set(item.index, row);
    }
  }

  return { items, rows };
}

const dishIndexOf = (meal: TrackedMeal): number => meal.ingredients[0]?.item?.index ?? 0;

function composeResponse(
  { items, rows }: SavedPlan,
  estimated: readonly TrackedMeal[]
): TrackMealResponse {
  const saved = items.flatMap((item): TrackedMeal[] => {
    const row = rows.get(item.index);

    return row ? [{ mealType: item.mealType, ingredients: [row] }] : [];
  });
  const byType = new Map<TrackedMeal['mealType'], TrackMealIngredient[]>();
  const dishes = [...saved, ...estimated.filter((meal) => meal.ingredients.length > 0)].sort(
    (a, b) => dishIndexOf(a) - dishIndexOf(b)
  );
  for (const { mealType, ingredients } of dishes) {
    byType.set(mealType, [...(byType.get(mealType) ?? []), ...ingredients]);
  }

  return {
    meals: [...byType].map(([mealType, list]) => ({
      mealType,
      mealName: [...new Set(list.map((row) => row.item?.name))].join(', '),
      ingredients: list,
    })),
  };
}

export async function estimateWithSavedItems(
  config: CoachAIConfig,
  input: MealInput,
  estimate: (text: string) => Promise<TrackMealResponse | null>,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  if (providerPolicyFor(config).skipsSavedItemRequests) {
    return estimate(input.text);
  }

  const plan = await bestEffort(
    'coachAI.matchSavedItems',
    () => planSavedItems(config, input, onProgress),
    () => null
  );
  if (!plan) {
    return estimate(input.text);
  }

  const { items, rows } = plan;
  const leftovers = items.filter((item) => !rows.has(item.index));
  if (leftovers.length === 0) {
    return composeResponse(plan, []);
  }

  const photos = input.images.length > 0;
  const logged = items.filter((item) => rows.has(item.index)).map((item) => item.name);
  const note = getDishScopeNote(
    leftovers.map((item) => item.name),
    { photos, logged: photos ? logged : [] }
  );
  const body =
    photos || rows.size === 0 ? input.text : leftovers.map((item) => item.phrase).join('\n');
  const response = await estimate([note, body].filter(Boolean).join('\n'));

  const wanted = new Set(leftovers.map((item) => normalizeFoodName(item.name)));
  const alreadyLogged = new Set(logged.map(normalizeFoodName).filter((name) => !wanted.has(name)));
  const meals = (response?.meals ?? []).filter(
    (meal) => !alreadyLogged.has(normalizeFoodName(meal.mealName ?? ''))
  );
  if (!meals.some((meal) => meal.ingredients?.length > 0)) {
    return null;
  }

  return composeResponse(
    plan,
    tagEstimatedMeals(meals, leftovers, { saidAll: photos, spareIndex: items.length })
  );
}

export async function savedMealRowsFor(
  foods: readonly IdentifiedFood[]
): Promise<{ rows: TrackMealIngredient[]; rest: IdentifiedFood[] }> {
  const library = await loadSavedLibrary();
  if (!library) {
    return { rows: [], rest: [...foods] };
  }

  const matches = await findSavedMatches(foods, library);
  const rows: TrackMealIngredient[] = [];
  const rest: IdentifiedFood[] = [];
  for (const [index, food] of foods.entries()) {
    const match = matches[index];
    const row =
      match?.kind === 'meal'
        ? await savedRow(match, food.grams, { index, name: food.name, said: true })
        : null;
    if (row) {
      rows.push(row);
    } else {
      rest.push(food);
    }
  }

  return { rows, rest };
}
