import { Bookmark } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { MenuButton } from '@/components/theme/MenuButton';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import type { MacroGrams } from '@/utils/dominantMacro';

import { GenericCard } from './GenericCard';

type MacroProps = {
  label: string;
  value: string;
  color: string;
  intuitiveMode?: boolean;
  divided?: boolean;
};

const Macro = ({ label, value, color, intuitiveMode = false, divided = false }: MacroProps) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      className={divided ? 'ml-3 flex-col gap-y-0.5 border-l pl-3' : 'flex-col gap-y-0.5'}
      style={divided ? { borderLeftColor: theme.colors.border.subtle } : undefined}
    >
      <Text className="font-bold" style={{ color, fontSize: theme.typography.fontSize.xs }}>
        {label}
      </Text>
      <Text
        className="font-bold"
        style={[
          { color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm },
          intuitiveMode ? blurFilter(4) : undefined,
        ]}
      >
        {intuitiveMode ? t('common.weightFormatG', { value: 0 }) : value}
      </Text>
    </View>
  );
};

type MealItemCardProps = {
  title: string;
  tags: string[];
  calories: number;
  macros: {
    protein: string;
    carbs: string;
    fat: string;
  };
  imageUrl?: string;
  macroGrams: MacroGrams;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onMenuPress: () => void;
};

export function MealItemCard({
  title,
  tags,
  calories,
  macros,
  imageUrl,
  macroGrams,
  isFavorite,
  onToggleFavorite,
  onMenuPress,
}: MealItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUrl);

  return (
    <GenericCard variant="flat">
      <View className="flex-row gap-x-4 p-4">
        <View className="relative">
          <View
            className="overflow-hidden rounded-control"
            style={{
              backgroundColor: theme.colors.background.separatorLight,
              height: theme.size[24],
              width: theme.size[24],
            }}
          >
            {imageUrl && !imageFailed ? (
              <Image
                source={{ uri: imageUrl }}
                className="h-full w-full"
                resizeMode="cover"
                onError={handleImageError}
              />
            ) : (
              <MealMacroIcon macros={macroGrams} size={theme.size[24]} />
            )}
          </View>
          <View
            className="absolute rounded-tag px-2 py-1"
            style={{
              bottom: theme.offset.badge,
              right: theme.offset.badge,
              borderWidth: theme.borderWidth.medium,
              borderColor: theme.colors.background.separatorLight,
              backgroundColor: theme.colors.accent.primary,
            }}
          >
            <Text
              className="font-bold"
              style={[
                { color: theme.colors.text.onAccent, fontSize: theme.typography.fontSize.xs },
                intuitiveEatingMode ? blurFilter(4) : undefined,
              ]}
            >
              {intuitiveEatingMode ? '0' : formatRoundedDecimal(toDisplay(calories), 2)} {unitLabel}
            </Text>
          </View>
        </View>
        <View className="flex-1">
          <View className="flex-row items-start justify-between gap-x-1">
            <View className="min-w-0 flex-1">
              <Text
                className="mb-0.5 font-bold"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.base,
                }}
              >
                {title}
              </Text>
              <Text
                className="font-medium"
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.xs,
                }}
              >
                {tags.reduce(
                  (first, second) => (first ? t('common.joinBullet', { first, second }) : second),
                  ''
                )}
              </Text>
            </View>
            {onToggleFavorite ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.joinBullet', {
                  first: isFavorite
                    ? t('food.meals.manageMealData.removeFromFavorites')
                    : t('food.meals.manageMealData.addToFavorites'),
                  second: title,
                })}
                accessibilityState={{ selected: isFavorite }}
                className="mr-2 h-11 w-11 items-center justify-center"
                onPress={onToggleFavorite}
              >
                <Bookmark
                  size={theme.iconSize.md}
                  color={theme.colors.accent.primary}
                  fill={isFavorite ? theme.colors.accent.primary : 'none'}
                />
              </Pressable>
            ) : null}
            <MenuButton
              accessibilityLabel={t('common.a11y.moreOptions')}
              size="sm"
              onPress={onMenuPress}
              color={theme.colors.text.secondary}
              testID={`meal-menu-${title}`}
            />
          </View>
          <View className="flex-row flex-wrap gap-y-1 pt-2">
            <Macro
              label={t('food.macros.proteinLegend')}
              value={macros.protein}
              color={theme.colors.status.errorLight}
              intuitiveMode={intuitiveEatingMode}
            />
            <Macro
              label={t('food.macros.carbsLegend')}
              value={macros.carbs}
              color={theme.colors.status.brandPale}
              intuitiveMode={intuitiveEatingMode}
              divided
            />
            <Macro
              label={t('food.macros.fatLegend')}
              value={macros.fat}
              color={theme.colors.status.amber}
              intuitiveMode={intuitiveEatingMode}
              divided
            />
          </View>
        </View>
      </View>
    </GenericCard>
  );
}
