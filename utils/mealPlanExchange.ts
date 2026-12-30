import { extractJsonCandidate } from '@/utils/aiOnboarding/contractParse';
import { buildExternalChatUrl, type ExternalTarget } from '@/utils/aiOnboarding/instructions';
import {
  MEAL_PLAN_EXAMPLE_URL,
  MEAL_PLAN_FILE_NAME,
  MEAL_PLAN_MAX_BYTES,
  MEAL_PLAN_OPEN_KIND,
  MEAL_PLAN_SCHEMA_ID,
  MEAL_PLAN_SCHEMA_URL,
  MEAL_PLAN_VERSION,
  MealPlanParseError,
  type MealPlanV1,
  normalizeMealPlan,
} from '@/utils/mealPlanContract';
import {
  buildOpenHttpsUrl,
  findOpenLinkInText,
  OPEN_LINK_BASE_URL,
  OPEN_LINK_SUGGESTED_MAX_CHARS,
} from '@/utils/openLink';
import { prompts, promptText } from '@/utils/promptText';
import { utf8ByteLength } from '@/utils/textBytes';

export * from '@/utils/mealPlanContract';

function readRawJson(text: string): MealPlanV1 {
  if (utf8ByteLength(text) > MEAL_PLAN_MAX_BYTES) {
    throw new MealPlanParseError('too-large');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new MealPlanParseError('invalid-json');
  }

  return normalizeMealPlan(raw);
}

/** The centralized open-link handler already decodes the JSON fragment. */
export function parseMealPlanDeepLinkPayload(payload: string): MealPlanV1 {
  return readRawJson(payload);
}

/** Accept the file, the assistant's JSON code block, or the existing private Open in Musclog link. */
export function parseMealPlanJson(text: string): MealPlanV1 {
  if (text.length > MEAL_PLAN_MAX_BYTES * 4 || utf8ByteLength(text) > MEAL_PLAN_MAX_BYTES * 4) {
    throw new MealPlanParseError('too-large');
  }

  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    return readRawJson(trimmed);
  }

  const link = findOpenLinkInText(trimmed);
  const candidate = extractJsonCandidate(trimmed);
  if (link && link.kind === MEAL_PLAN_OPEN_KIND) {
    try {
      return parseMealPlanDeepLinkPayload(link.payload);
    } catch (error) {
      if (!candidate) {
        throw error;
      }
    }
  }

  if (trimmed.startsWith('[') && !link) {
    return readRawJson(trimmed);
  }

  if (candidate) {
    return readRawJson(candidate);
  }

  throw new MealPlanParseError(link ? 'invalid-link' : 'invalid-json');
}

/** A too-large share stays a JSON file rather than producing a link likely to be truncated. */
export function encodeMealPlanDeepLink(plan: MealPlanV1): string | null {
  const validated = normalizeMealPlan(plan);
  const json = JSON.stringify(validated);
  if (utf8ByteLength(json) > MEAL_PLAN_MAX_BYTES) {
    return null;
  }

  const url = buildOpenHttpsUrl({ kind: MEAL_PLAN_OPEN_KIND, payload: json });
  return url.length <= OPEN_LINK_SUGGESTED_MAX_CHARS ? url : null;
}

export function mealPlanAssistantUrl(target: ExternalTarget, prompt: string) {
  return buildExternalChatUrl(target, prompt);
}

export function buildMealPlanPrompt(languageTag = 'en'): string {
  const language = /^[A-Za-z0-9-]{1,35}$/.test(languageTag) ? languageTag : 'en';
  const compactExample = JSON.stringify({
    schema: MEAL_PLAN_SCHEMA_ID,
    version: MEAL_PLAN_VERSION,
    name: prompts.mealPlanHandoff.example.planName,
    recipes: [
      {
        id: 'my-lunch',
        name: prompts.mealPlanHandoff.example.recipeName,
        servings: 2,
        ingredients: [
          {
            name: prompts.mealPlanHandoff.example.ingredientName,
            grams: 200,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 100, protein: 3, carbs: 20, fat: 1, fiber: 2 },
          },
        ],
      },
    ],
    meals: [
      { day: 1, mealType: 'lunch', recipeId: 'my-lunch', servings: 1 },
      { day: 3, mealType: 'lunch', recipeId: 'my-lunch', servings: 1 },
    ],
  });
  return promptText(prompts.mealPlanHandoff.prompt, {
    language,
    schemaUrl: MEAL_PLAN_SCHEMA_URL,
    exampleUrl: MEAL_PLAN_EXAMPLE_URL,
    example: compactExample,
    fileName: MEAL_PLAN_FILE_NAME,
    linkBaseUrl: OPEN_LINK_BASE_URL,
    openKind: MEAL_PLAN_OPEN_KIND,
    maxChars: OPEN_LINK_SUGGESTED_MAX_CHARS,
  });
}
