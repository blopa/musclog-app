import type { TFunction } from 'i18next';
import { Apple, Coffee, Moon, MoreHorizontal, Utensils } from 'lucide-react-native';

import type { SelectorOption } from '@/components/OptionsSelector';
import type { MealType } from '@/database/models';
import type { Theme } from '@/theme';

export const getMealTypeOptions = (theme: Theme, t: TFunction): SelectorOption<MealType>[] => [
  {
    id: 'breakfast',
    label: t('food.meals.breakfast'),
    description: t('food.meals.descriptions.breakfast'),
    icon: Coffee,
    iconBgColor: theme.colors.tint.warning10,
    iconColor: theme.colors.status.warning,
  },
  {
    id: 'lunch',
    label: t('food.meals.lunch'),
    description: t('food.meals.descriptions.lunch'),
    icon: Utensils,
    iconBgColor: theme.colors.tint.info10,
    iconColor: theme.colors.status.info,
  },
  {
    id: 'dinner',
    label: t('food.meals.dinner'),
    description: t('food.meals.descriptions.dinner'),
    icon: Moon,
    iconBgColor: theme.colors.tint.purple10,
    iconColor: theme.colors.status.purple,
  },
  {
    id: 'snack',
    label: t('food.meals.snacks'),
    description: t('food.meals.descriptions.snack'),
    icon: Apple,
    iconBgColor: theme.colors.tint.success20,
    iconColor: theme.colors.status.success,
  },
  {
    id: 'other',
    label: t('food.meals.other'),
    description: t('food.meals.descriptions.other'),
    icon: MoreHorizontal,
    iconBgColor: theme.colors.status.neutralWash,
    iconColor: theme.colors.text.secondary,
  },
];

export function getMealTypeLabel(mealType: MealType, t: TFunction): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (mealType) {
    case 'breakfast':
      return t('food.meals.breakfast');
    case 'lunch':
      return t('food.meals.lunch');
    case 'dinner':
      return t('food.meals.dinner');
    case 'snack':
      return t('food.meals.snack');
    default:
      return t('food.meals.other');
  }
}

export const getMealTypeTabs = (t: TFunction): { id: MealType; label: string }[] => [
  { id: 'breakfast', label: t('food.meals.breakfast') },
  { id: 'lunch', label: t('food.meals.lunch') },
  { id: 'dinner', label: t('food.meals.dinner') },
  { id: 'snack', label: t('food.meals.snacks') },
  { id: 'other', label: t('food.meals.other') },
];
