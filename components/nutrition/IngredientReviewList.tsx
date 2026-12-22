import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { TextButton } from '@/components/theme/TextButton';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

export type IngredientReviewItem = {
  key: string;
  name: string;
  amount: string;
  details?: ReactNode;
  onChange: () => void;
  changeTestID?: string;
  trailing?: ReactNode;
};

/** Shared, non-interactive rows for ingredient review. The actions are separate controls. */
export function IngredientReviewList({
  items,
  disabled = false,
  blurAmount = false,
}: {
  items: readonly IngredientReviewItem[];
  disabled?: boolean;
  blurAmount?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { skin } = theme;
  const divider = isPlated(skin)
    ? { borderTopWidth: skin.outline.regular, borderTopColor: skin.tones.dark.outline }
    : { borderTopWidth: 1, borderTopColor: theme.colors.border.light };

  return (
    <View>
      {items.map((item, index) => (
        <View className="gap-1 py-2" key={item.key} style={index === 0 ? undefined : divider}>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className="min-w-0 flex-1 text-sm font-medium text-text-primary">
              {item.name}
            </Text>
            <Text
              className="shrink-0 text-sm font-medium tabular-nums text-text-primary"
              style={blurAmount ? blurFilter(4) : undefined}
            >
              {item.amount}
            </Text>
          </View>
          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
            {item.details ? (
              <View className="min-w-0 grow basis-[160px] gap-0.5">{item.details}</View>
            ) : null}
            <View className="ml-auto shrink-0 flex-row items-center gap-2">
              <TextButton
                label={t('food.estimateReview.change')}
                accessibilityLabel={t('food.estimateReview.changeFood', { name: item.name })}
                disabled={disabled}
                testID={item.changeTestID}
                onPress={item.onChange}
              />
              {item.trailing}
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}
