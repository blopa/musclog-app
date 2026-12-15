import { useMemo } from 'react';

import type { FoodLogIcon } from '@/utils/foodLogIcon';

import { useTheme } from './useTheme';

export type FoodIconColors = Record<FoodLogIcon, { color: string; bg: string }>;

export function useFoodIconColors(): FoodIconColors {
  const theme = useTheme();

  return useMemo<FoodIconColors>(
    () => ({
      restaurant: {
        color: theme.colors.status.brandBright,
        bg: theme.colors.status.brandBright10,
      },
      egg: { color: theme.colors.status.indigo, bg: theme.colors.status.indigo10 },
      'local-pizza': { color: theme.colors.status.warning, bg: theme.colors.status.warning10 },
      'fitness-center': {
        color: theme.colors.status.brandBright,
        bg: theme.colors.status.brandBright10,
      },
      'restaurant-menu': { color: theme.colors.status.info, bg: theme.colors.status.info10 },
    }),
    [theme]
  );
}
