import { Plus } from 'lucide-react-native';
import {
  SKELETON_HIDDEN_PROPS,
  SkeletonLoader,
  useSkeletonMask,
} from 'platework/src/components/SkeletonLoader';
import { PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { PlatedResultRow } from 'platework/src/skin/PlatedResultRow';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { addOpacityToHex } from 'platework/theme/color';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Pressable, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';
import { type UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { foodOriginLabelKey } from '@/utils/foodOriginLabel';

export type FoodSearchItem = UnifiedFoodResult & {
  image?: ImageSourcePropType;
  grade?: string;
  gradeColor?: string;
  lastGramWeight?: number;
};

type FoodSearchItemCardProps = {
  food: FoodSearchItem;
  onAddPress: () => void;
  index?: number;
};

export function FoodSearchItemCard({ food, onAddPress, index = 0 }: FoodSearchItemCardProps) {
  const theme = useTheme();
  const intake = useIntakeMask();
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

    return <MealMacroIcon macros={food} size={theme.size['12']} id={food.id} />;
  };

  const subtitle = intake.isHidden
    ? food.brand?.trim() || food.category || t(foodOriginLabelKey(food.originSource ?? food.source))
    : food.description;

  const macroLine = t('food.manageFoodLibrary.macrosFormat', {
    protein: intake.mask(formatRoundedDecimal(food.protein ?? 0, 2)),
    carbs: intake.mask(formatRoundedDecimal(food.carbs ?? 0, 2)),
    fat: intake.mask(formatRoundedDecimal(food.fat ?? 0, 2)),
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
                : theme.colors.tint.primary5,
              borderColor: food.gradeColor
                ? addOpacityToHex(food.gradeColor, theme.colors.opacity.subtle)
                : theme.colors.tint.primary20,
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
      {subtitle ? (
        <Text className="truncate text-sm text-text-secondary" numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
      <Text className="mt-0.5 text-xs text-text-secondary" style={intake.blur}>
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
            imageUrl={imageUrl}
            onImageError={handleImageError}
            art={
              food.image ? (
                <Image source={food.image} className="h-full w-full" resizeMode="cover" />
              ) : (
                <MealMacroIcon macros={food} size={theme.size['10']} id={food.id} />
              )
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
        className="shrink-0 items-center justify-center overflow-hidden rounded-control"
        style={{
          width: theme.size['12'],
          height: theme.size['12'],
          backgroundColor: theme.colors.background.card,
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

export function FoodSearchItemCardSkeleton({ index }: { index: number }) {
  const theme = useTheme();
  const color = theme.colors.background.ink10;
  const mask = useSkeletonMask(true, color);

  const details = (
    <>
      {mask(<Text className="font-semibold"> </Text>, 'w-3/5')}
      {mask(<Text className="text-sm"> </Text>, 'w-4/5')}
      {mask(<Text className="mt-0.5 text-xs"> </Text>, 'w-2/5')}
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <View {...SKELETON_HIDDEN_PROPS}>
        <PlatedResultRow index={index} tile={<PlatedOptionTile index={index} art={<View />} />}>
          {details}
        </PlatedResultRow>
      </View>
    );
  }

  return (
    <SkinBox
      {...SKELETON_HIDDEN_PROPS}
      className="flex-row items-center gap-3 rounded-card border border-border-light bg-bg-tint p-3"
    >
      <SkeletonLoader
        width={theme.size['12']}
        height={theme.size['12']}
        borderRadius={theme.borderRadius.md}
        color={color}
      />
      <View className="min-w-0 flex-1">{details}</View>
      <SkeletonLoader
        width={theme.size['44']}
        height={theme.size['44']}
        borderRadius={theme.borderRadius.full}
        color={color}
      />
    </SkinBox>
  );
}
