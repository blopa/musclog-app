import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { withMealTotals } from '@/database/services/mealResolution';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import type { MacroGrams } from '@/utils/dominantMacro';

export type MealTagId = 'breakfast' | 'dinner' | 'high-protein' | 'keto' | 'lunch' | 'vegetarian';

export type MealTag = { id: MealTagId; label: string };

export type MealCardData = {
  isFavorite: boolean;
  id: string;
  title: string;
  tags: MealTag[];
  calories: number;
  macros: {
    protein: string;
    carbs: string;
    fat: string;
  };
  imageUrl?: string;
  macroGrams: MacroGrams;
};

const MEAL_TAG_LABEL_KEYS: Record<MealTagId, string> = {
  breakfast: 'meals.tags.breakfast',
  dinner: 'meals.tags.dinner',
  'high-protein': 'meals.tags.highProtein',
  keto: 'meals.tags.ketoFriendly',
  lunch: 'meals.tags.lunch',
  vegetarian: 'meals.tags.vegetarian',
};

const deriveTags = (
  nutrients: { protein: number; carbs: number; fat: number },
  name: string,
  t: TFunction,
  description?: string
): MealTag[] => {
  const ids: MealTagId[] = [];

  if (nutrients.protein >= 40) {
    ids.push('high-protein');
  }

  if (nutrients.carbs < 20) {
    ids.push('keto');
  }

  const fullText = `${name} ${description || ''}`.toLowerCase();
  if (
    fullText.includes('vegetarian') ||
    (fullText.includes('egg') && !fullText.includes('chicken') && !fullText.includes('salmon'))
  ) {
    ids.push('vegetarian');
  }

  const lowerName = name.toLowerCase();
  if (
    lowerName.includes('breakfast') ||
    lowerName.includes('oatmeal') ||
    lowerName.includes('toast')
  ) {
    ids.push('breakfast');
  } else if (lowerName.includes('lunch') || lowerName.includes('bowl')) {
    ids.push('lunch');
  } else if (lowerName.includes('dinner') || lowerName.includes('salad')) {
    ids.push('dinner');
  }

  return ids.map((id) => ({ id, label: t(MEAL_TAG_LABEL_KEYS[id]) }));
};

type MealWithTotals = Awaited<ReturnType<typeof withMealTotals<Meal>>>[number];

const NO_TOTALS: MealWithTotals[] = [];

const readMealTotals = async (meals: Meal[]): Promise<MealWithTotals[]> =>
  meals.length === 0 ? NO_TOTALS : withMealTotals(meals);

export function useMealCards(meals: Meal[], isLoading: boolean) {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { previous: mealTotals, isLoading: isTransforming } = useKeyedAsync(
    isLoading ? null : meals,
    readMealTotals,
    NO_TOTALS,
    { scope: 'MyMealsModal.transformMeals' }
  );
  const mealCardsData = useMemo<MealCardData[]>(
    () =>
      mealTotals.map(({ meal, totals }) => ({
        id: meal.id,
        isFavorite: meal.isFavorite,
        title: meal.name ?? t('meals.untitledMeal'),
        tags: deriveTags(totals, meal.name ?? '', t, meal.description),
        calories: totals.calories,
        macros: {
          protein: t('common.weightFormatG', { value: formatRoundedDecimal(totals.protein, 2) }),
          carbs: t('common.weightFormatG', { value: formatRoundedDecimal(totals.carbs, 2) }),
          fat: t('common.weightFormatG', { value: formatRoundedDecimal(totals.fat, 2) }),
        },
        imageUrl: meal.imageUrl ?? undefined,
        macroGrams: totals,
      })),
    [mealTotals, t, formatRoundedDecimal]
  );

  return { mealCardsData, isTransforming };
}
