import { Bookmark } from 'lucide-react-native';
import { CardStatRow } from 'platework/src/components/CardStatRow';
import { GenericCard } from 'platework/src/components/GenericCard';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { IconButton } from 'platework/src/components/IconButton';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated, listCardTone, tiltFor } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';
import type { MacroGrams } from '@/utils/dominantMacro';

const PHOTO_SIZE = 56;
const MIN_WIDTH_WITH_FAVORITE = 306;

type MealItemCardProps = {
  id?: string;
  title: string;
  tags: string[];
  calories: number;
  imageUrl?: string;
  macroGrams: MacroGrams;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onMenuPress: () => void;
  index?: number;
};

export function MealItemCard({
  id,
  title,
  tags,
  calories,
  imageUrl,
  macroGrams,
  isFavorite,
  onToggleFavorite,
  onMenuPress,
  index = 0,
}: MealItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const intake = useIntakeMask();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUrl);
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const hasRoomForFavorite = width === null || width / fontScale >= MIN_WIDTH_WITH_FAVORITE;
  const joinedTags = tags.reduce(
    (first, second) => (first ? t('common.joinBullet', { first, second }) : second),
    ''
  );
  const calorieValue = intake.mask(formatRoundedDecimal(toDisplay(calories), 2));
  const macro = (value: number | null | undefined) =>
    t('common.weightFormatG', { value: intake.mask(formatRoundedDecimal(value ?? 0, 2)) });
  const photo =
    imageUrl && !imageFailed ? (
      <Image
        source={{ uri: imageUrl }}
        className="h-full w-full"
        resizeMode="cover"
        onError={handleImageError}
      />
    ) : (
      <MealMacroIcon macros={macroGrams} size={PHOTO_SIZE} id={id} />
    );
  const favoriteLabel = t('common.joinBullet', {
    first: isFavorite
      ? t('food.meals.manageMealData.removeFromFavorites')
      : t('food.meals.manageMealData.addToFavorites'),
    second: title,
  });

  const stats = [
    { label: unitLabel, value: calorieValue, labelColor: theme.colors.text.tertiary },
    {
      label: t('food.macros.proteinLegend'),
      value: macro(macroGrams.protein),
      labelColor: theme.colors.status.errorLight,
    },
    {
      label: t('food.macros.carbsLegend'),
      value: macro(macroGrams.carbs),
      labelColor: theme.colors.status.brandPale,
    },
    {
      label: t('food.macros.fatLegend'),
      value: macro(macroGrams.fat),
      labelColor: theme.colors.status.amber,
    },
  ];
  const figures = (
    <CardStatRow stats={stats} valueStyle={intake.blur} compact={!hasRoomForFavorite} />
  );
  const actions = (
    <>
      {onToggleFavorite && hasRoomForFavorite ? (
        <IconButton
          icon={Bookmark}
          filled={isFavorite}
          variant="header"
          flatInk={isFavorite ? theme.colors.accent.primary : theme.colors.text.secondary}
          size="sm"
          accessibilityLabel={favoriteLabel}
          accessibilityState={{ selected: isFavorite }}
          onPress={onToggleFavorite}
        />
      ) : null}
      <HeaderMenuButton size="sm" onPress={onMenuPress} testID={`meal-menu-${title}`} />
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <View onLayout={onLayout}>
        <PlatedBandCard
          trailingWraps="never"
          tone={listCardTone(index)}
          title={title}
          subtitle={joinedTags}
          leading={
            <SkinSurface
              tone="paper"
              plate="sm"
              outline="regular"
              tier="rect"
              radius={theme.borderRadius.inner}
              style={{ transform: [{ rotate: `${tiltFor(index)}deg` }] }}
              faceStyle={{
                height: PHOTO_SIZE,
                overflow: 'hidden',
                width: PHOTO_SIZE,
              }}
            >
              {photo}
            </SkinSurface>
          }
          trailing={actions}
        >
          {figures}
        </PlatedBandCard>
      </View>
    );
  }

  return (
    <View onLayout={onLayout}>
      <GenericCard variant="flat">
        <View className="flex-row items-center gap-3 p-3">
          <View
            className="overflow-hidden rounded-control"
            style={{
              backgroundColor: theme.colors.background.separatorLight,
              height: PHOTO_SIZE,
              width: PHOTO_SIZE,
            }}
          >
            {photo}
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-base font-semibold text-text-primary">{title}</Text>
            {joinedTags ? (
              <Text className="text-xs font-medium text-text-tertiary">{joinedTags}</Text>
            ) : null}
          </View>
          <View className="shrink-0 flex-row">{actions}</View>
        </View>
        {figures}
      </GenericCard>
    </View>
  );
}
