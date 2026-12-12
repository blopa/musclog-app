import { type LucideIcon, Plus, UtensilsCrossed } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Pressable, Text, View } from 'react-native';

import { PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { PlatedResultRow } from '@/components/skin/PlatedResultRow';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useTheme } from '@/hooks/useTheme';
import { type UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { addOpacityToHex } from '@/theme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

type FoodItem = UnifiedFoodResult & {
  iconComponent?: LucideIcon;
  iconName?: string;
  iconColor?: string;
  iconBgColor?: string;
  image?: ImageSourcePropType;
  grade?: string;
  gradeColor?: string;
};

type FoodSearchItemCardProps = {
  food: FoodItem;
  onAddPress: () => void;
  intuitiveMode?: boolean;
  index?: number;
};

export function FoodSearchItemCard({
  food,
  onAddPress,
  intuitiveMode = false,
  index = 0,
}: FoodSearchItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(food.imageUrl);
  const imageUrl = imageFailed ? undefined : food.imageUrl;
  const renderFoodVisual = () => {
    if (food.image) {
      return (
        <Image
          source={food.image}
          className="h-full w-full"
          resizeMode="cover"
          style={{ borderRadius: theme.borderRadius.xl }}
        />
      );
    }

    if (imageUrl) {
      return (
        <Image
          source={{ uri: imageUrl }}
          className="h-full w-full"
          resizeMode="cover"
          style={{ borderRadius: theme.borderRadius.xl }}
          onError={handleImageError}
        />
      );
    }

    if (food.iconComponent) {
      const Icon = food.iconComponent;
      return (
        <Icon size={theme.iconSize.lg} color={food.iconColor ?? theme.colors.text.secondary} />
      );
    }

    if (food.iconName === 'utensils-crossed') {
      return (
        <UtensilsCrossed
          size={theme.iconSize.lg}
          color={food.iconColor ?? theme.colors.accent.primary}
        />
      );
    }

    return <View className="h-full w-full opacity-80" />;
  };

  const macroLine = t('food.manageFoodLibrary.macrosFormat', {
    protein: intuitiveMode ? '0' : formatRoundedDecimal(food.protein ?? 0, 2),
    carbs: intuitiveMode ? '0' : formatRoundedDecimal(food.carbs ?? 0, 2),
    fat: intuitiveMode ? '0' : formatRoundedDecimal(food.fat ?? 0, 2),
  });

  const details = (
    <>
      <View className="flex-row items-start justify-between">
        <Text className="flex-1 truncate pr-2 font-semibold text-text-primary" numberOfLines={1}>
          {food.name}
        </Text>
        {food.grade ? (
          <View
            className="rounded-tag border px-1.5 py-0.5"
            style={{
              backgroundColor: food.gradeColor
                ? addOpacityToHex(food.gradeColor, theme.colors.opacity.veryLight)
                : theme.colors.accent.primary5,
              borderColor: food.gradeColor
                ? addOpacityToHex(food.gradeColor, theme.colors.opacity.subtle)
                : theme.colors.accent.primary20,
            }}
          >
            <Text
              className="font-bold"
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: food.gradeColor || theme.colors.accent.primary,
              }}
            >
              {food.grade}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        className="truncate text-sm text-text-secondary"
        numberOfLines={1}
        style={intuitiveMode ? blurFilter(4) : undefined}
      >
        {food.description}
      </Text>
      <Text
        className="mt-0.5 text-xs text-text-secondary"
        style={intuitiveMode ? blurFilter(4) : undefined}
      >
        {macroLine}
      </Text>
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <PlatedResultRow
        index={index}
        onPress={onAddPress}
        onAddPress={onAddPress}
        tile={
          <PlatedOptionTile
            index={index}
            icon={food.iconComponent ?? UtensilsCrossed}
            imageUrl={imageUrl}
            onImageError={handleImageError}
            art={
              food.image ? (
                <Image source={food.image} className="h-full w-full" resizeMode="cover" />
              ) : undefined
            }
          />
        }
      >
        {details}
      </PlatedResultRow>
    );
  }

  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-card border border-border-light bg-bg-tint p-3 active:scale-[0.98]"
      onPress={onAddPress}
    >
      <View
        className="h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-control border"
        style={{
          backgroundColor: food.iconBgColor || theme.colors.background.card,
          borderColor: food.iconColor
            ? addOpacityToHex(food.iconColor, theme.colors.opacity.subtle)
            : 'transparent',
        }}
      >
        {renderFoodVisual()}
      </View>

      <View className="min-w-0 flex-1">{details}</View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.a11y.add')}
        className="h-11 w-11 items-center justify-center rounded-full bg-bg-tint active:bg-accent-primary"
        hitSlop={4}
        onPress={onAddPress}
        style={{
          backgroundColor: theme.colors.background.card,
        }}
      >
        <Plus size={theme.iconSize.lg} color={theme.colors.accent.primary} />
      </Pressable>
    </Pressable>
  );
}
