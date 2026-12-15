import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { withMealTotals } from '@/database/services/mealResolution';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import i18n from '@/lang/lang';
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

  return ids.map((id) => ({ id, label: i18n.t(MEAL_TAG_LABEL_KEYS[id]) }));
};

type MealCardsInput = {
  meals: Meal[];
  t: TFunction;
  formatRoundedDecimal: ReturnType<typeof useFormatAppNumber>['formatRoundedDecimal'];
};

const NO_CARDS: MealCardData[] = [];

const buildMealCards = async ({
  meals,
  t,
  formatRoundedDecimal,
}: MealCardsInput): Promise<MealCardData[]> => {
  if (meals.length === 0) {
    return NO_CARDS;
  }

  return (await withMealTotals(meals)).map(({ meal, totals: nutrients }) => {
    const tags = deriveTags(nutrients, meal.name ?? '', meal.description);

    return {
      id: meal.id,
      isFavorite: meal.isFavorite,
      title: meal.name ?? t('meals.untitledMeal'),
      tags,
      calories: nutrients.calories,
      macros: {
        protein: t('common.weightFormatG', {
          value: formatRoundedDecimal(nutrients.protein, 2),
        }),
        carbs: t('common.weightFormatG', {
          value: formatRoundedDecimal(nutrients.carbs, 2),
        }),
        fat: t('common.weightFormatG', {
          value: formatRoundedDecimal(nutrients.fat, 2),
        }),
      },
      imageUrl: meal.imageUrl ?? undefined,
      macroGrams: nutrients,
    };
  });
};

export function useMealCards(meals: Meal[], isLoading: boolean) {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const input = useMemo<MealCardsInput>(
    () => ({ meals, t, formatRoundedDecimal }),
    [meals, t, formatRoundedDecimal]
  );
  const { value, isLoading: isTransforming } = useKeyedAsync(
    isLoading ? null : input,
    buildMealCards,
    NO_CARDS,
    { scope: 'MyMealsModal.transformMeals', keepPrevious: true }
  );

  return { mealCardsData: value, isTransforming };
}
