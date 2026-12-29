import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type IngredientReviewItem = {
  key: string;
  name: string;
  amount: string;
  details?: ReactNode;
  onChange?: () => void;
  changeTestID?: string;
};

export function useIngredientDivider() {
  const { colors, skin } = useTheme();

  return isPlated(skin)
    ? { borderTopWidth: skin.outline.regular, borderTopColor: skin.tones.dark.outline }
    : { borderTopWidth: 1, borderTopColor: colors.border.light };
}

/** One full-width target per ingredient, with a non-interactive chevron. */
export function IngredientReviewList({
  items,
  disabled = false,
}: {
  items: readonly IngredientReviewItem[];
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const divider = useIngredientDivider();

  return (
    <View>
      {items.map((item, index) => {
        const style = index === 0 ? undefined : divider;
        const text = (
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-sm font-medium text-text-primary">{item.name}</Text>
            <View className="flex-row flex-wrap items-start gap-x-2 gap-y-1">
              <Text className="text-xs tabular-nums text-text-secondary">{item.amount}</Text>
              {item.details}
            </View>
          </View>
        );

        if (!item.onChange) {
          return (
            <View
              key={item.key}
              className="min-h-12 flex-row items-center gap-3 py-3"
              style={style}
            >
              {text}
            </View>
          );
        }

        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={t('food.estimateReview.ingredientDetailsFor', { name: item.name })}
            accessibilityState={{ disabled }}
            disabled={disabled}
            testID={item.changeTestID}
            onPress={item.onChange}
            className="min-h-12 flex-row items-center gap-3 py-3 active:opacity-70"
            style={style}
          >
            {text}
            <ChevronIndicator
              icon={ChevronRight}
              size={theme.iconSize.md}
              color={theme.colors.text.secondary}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
