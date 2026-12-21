import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinReadout } from '@/components/skin/SkinReadout';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { contrastLineOn } from '@/theme.color';
import type { MealNutrients } from '@/utils/recipeGraph';
import { isPlated, MACRO_TONES } from '@/utils/skin';

const MACROS = [
  { key: 'protein', tone: MACRO_TONES.protein, label: 'nutrition.protein' },
  { key: 'carbs', tone: MACRO_TONES.carbs, label: 'nutrition.carbs' },
  { key: 'fat', tone: MACRO_TONES.fat, label: 'nutrition.fat' },
  { key: 'fiber', tone: 'cyan', label: 'nutrition.fiber' },
] as const;

export function MealPrepMacroTiles({
  values,
  compact = false,
}: {
  values?: MealNutrients;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { formatDecimal } = useFormatAppNumber();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const plated = isPlated(theme.skin) ? theme.skin : undefined;
  const pairs = [MACROS.slice(0, 2), MACROS.slice(2)];

  return (
    <View className="flex-row flex-wrap gap-2" testID="meal-prep-macros">
      {pairs.map((pair) => (
        <View
          key={pair[0].key}
          className="flex-1 flex-row gap-2"
          style={{ minWidth: 120 * Math.min(fontScale, 2), maxWidth: '100%' }}
        >
          {pair.map(({ key, label: labelKey, tone }) => {
            const label = t(labelKey);
            const value = values ? `${formatDecimal(values[key], 1)} g` : '—';
            return plated ? (
              <PlatedStatTile
                key={key}
                compact={compact}
                tone={tone}
                accent={contrastLineOn(plated.tones[tone].fill, theme.colors.background.primary)}
                label={label}
                value={value}
              />
            ) : (
              <SkinReadout
                key={key}
                className="min-w-0 flex-1"
                padding={{ paddingHorizontal: 8, paddingVertical: compact ? 6 : 8 }}
              >
                <Text
                  className="text-xs text-text-secondary"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {label}
                </Text>
                <Text
                  className="text-sm font-semibold tabular-nums text-text-primary"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {value}
                </Text>
              </SkinReadout>
            );
          })}
        </View>
      ))}
    </View>
  );
}
