import type { MealType } from '@/database/models/NutritionLog';
import i18n, { AVAILABLE_LANGUAGES } from '@/lang/lang';
import { foldSpoken } from '@/utils/textTokens';

type NamedMeal = Exclude<MealType, 'other'>;

const MEAL_LABEL_KEYS: Record<NamedMeal, readonly string[]> = {
  breakfast: ['food.meals.breakfast'],
  lunch: ['food.meals.lunch'],
  dinner: ['food.meals.dinner'],
  snack: ['food.meals.snack', 'food.meals.snacks'],
};

const SPOKEN_ONLY_WORDS: Record<NamedMeal, readonly string[]> = {
  breakfast: ['pequeno almoço'],
  lunch: [],
  dinner: ['supper', 'avondeten', 'abendbrot'],
  snack: ['tussendoortje', 'goûter', 'merenda'],
};

function normalizeMealText(text: string): string {
  return foldSpoken(text)
    .replace(/[\s-]+/g, ' ')
    .trim()
    .replace(/^[.,;:!?¡¿"']+|[.,;:!?¡¿"']+$/g, '')
    .trim();
}

let mealByWord: Map<string, MealType> | null = null;

function buildMealByWord(): Map<string, MealType> {
  const words = new Map<string, MealType>();
  const translators = AVAILABLE_LANGUAGES.map((language) => i18n.getFixedT(language));
  for (const meal of Object.keys(MEAL_LABEL_KEYS) as NamedMeal[]) {
    const labels = MEAL_LABEL_KEYS[meal].flatMap((key) => translators.map((t) => String(t(key))));
    for (const word of [...labels, ...SPOKEN_ONLY_WORDS[meal]]) {
      words.set(normalizeMealText(word), meal);
    }
  }

  return words;
}

export function mealOfWord(text: string): MealType | null {
  mealByWord ??= buildMealByWord();

  return mealByWord.get(normalizeMealText(text)) ?? null;
}
