import { Bookmark } from 'lucide-react-native';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';

type MealFavoriteToggleProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
};

export function MealFavoriteToggle({ value, onValueChange }: MealFavoriteToggleProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <ToggleInput
      items={[
        {
          key: 'favorite',
          label: t('food.meals.manageMealData.addToFavorites'),
          subtitle: t('food.meals.manageMealData.addToFavoritesDesc'),
          icon: (
            <Bookmark
              size={theme.iconSize.md}
              color={value ? theme.colors.accent.primary : theme.colors.text.tertiary}
              fill={value ? theme.colors.accent.primary : 'transparent'}
            />
          ),
          value,
          onValueChange,
        },
      ]}
    />
  );
}
