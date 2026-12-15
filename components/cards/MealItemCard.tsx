import { Bookmark, MoreVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedStatStrip } from '@/components/skin/PlatedStatStrip';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { IconButton } from '@/components/theme/IconButton';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import type { MacroGrams } from '@/utils/dominantMacro';
import { isPlated, LIST_CARD_TONES, tiltFor } from '@/utils/skin';

import { GenericCard } from './GenericCard';

const PHOTO_SIZE = 56;
const MIN_WIDTH_WITH_FAVORITE = 306;

type MacroProps = {
  label: string;
  value: string;
  color: string;
  blurred?: boolean;
  divided?: boolean;
};

const Macro = ({ label, value, color, blurred = false, divided = false }: MacroProps) => {
  const theme = useTheme();

  return (
    <View
      className={`grow items-center px-1 py-2.5 ${divided ? 'border-l' : ''}`}
      style={divided ? { borderLeftColor: theme.colors.border.light } : undefined}
    >
      <Text className="text-xs font-semibold" style={{ color }}>
        {label}
      </Text>
      <Text
        className="text-base font-semibold tabular-nums text-text-primary"
        style={blurred ? blurFilter(4) : undefined}
      >
        {value}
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
  index?: number;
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
  index = 0,
}: MealItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUrl);
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const hasRoomForFavorite = width === null || width / fontScale >= MIN_WIDTH_WITH_FAVORITE;
  const joinedTags = tags.reduce(
    (first, second) => (first ? t('common.joinBullet', { first, second }) : second),
    ''
  );
  const calorieValue = intuitiveEatingMode ? '0' : formatRoundedDecimal(toDisplay(calories), 2);
  const macro = (value: string) =>
    intuitiveEatingMode ? t('common.weightFormatG', { value: 0 }) : value;
  const photo =
    imageUrl && !imageFailed ? (
      <Image
        source={{ uri: imageUrl }}
        className="h-full w-full"
        resizeMode="cover"
        onError={handleImageError}
      />
    ) : (
      <MealMacroIcon macros={macroGrams} size={PHOTO_SIZE} />
    );
  const favoriteLabel = t('common.joinBullet', {
    first: isFavorite
      ? t('food.meals.manageMealData.removeFromFavorites')
      : t('food.meals.manageMealData.addToFavorites'),
    second: title,
  });

  if (isPlated(theme.skin)) {
    const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];
    return (
      <View onLayout={onLayout}>
        <PlatedBandCard
          trailingStaysBeside
          tone={tone}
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
          trailing={
            <>
              {onToggleFavorite && hasRoomForFavorite ? (
                <IconButton
                  icon={Bookmark}
                  filled={isFavorite}
                  variant="header"
                  size="sm"
                  accessibilityLabel={favoriteLabel}
                  accessibilityState={{ selected: isFavorite }}
                  onPress={onToggleFavorite}
                />
              ) : null}
              <IconButton
                icon={MoreVertical}
                variant="header"
                size="sm"
                accessibilityLabel={t('common.a11y.moreOptions')}
                onPress={onMenuPress}
                testID={`meal-menu-${title}`}
              />
            </>
          }
        >
          <PlatedStatStrip
            blurred={intuitiveEatingMode}
            compact={!hasRoomForFavorite}
            stats={[
              { label: unitLabel, value: calorieValue },
              { label: t('food.macros.proteinLegend'), value: macro(macros.protein) },
              { label: t('food.macros.carbsLegend'), value: macro(macros.carbs) },
              { label: t('food.macros.fatLegend'), value: macro(macros.fat) },
            ]}
          />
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
          <View className="shrink-0 flex-row">
            {onToggleFavorite && hasRoomForFavorite ? (
              <IconButton
                icon={Bookmark}
                filled={isFavorite}
                color={isFavorite ? theme.colors.accent.primary : theme.colors.text.secondary}
                variant="ghost"
                size="sm"
                accessibilityLabel={favoriteLabel}
                accessibilityState={{ selected: isFavorite }}
                onPress={onToggleFavorite}
              />
            ) : null}
            <IconButton
              icon={MoreVertical}
              color={theme.colors.text.secondary}
              variant="ghost"
              size="sm"
              accessibilityLabel={t('common.a11y.moreOptions')}
              onPress={onMenuPress}
              testID={`meal-menu-${title}`}
            />
          </View>
        </View>
        <View
          className="flex-row flex-wrap border-t"
          style={{ borderTopColor: theme.colors.border.light }}
        >
          <Macro
            label={unitLabel}
            value={calorieValue}
            color={theme.colors.text.tertiary}
            blurred={intuitiveEatingMode}
          />
          <Macro
            label={t('food.macros.proteinLegend')}
            value={macro(macros.protein)}
            color={theme.colors.status.errorLight}
            blurred={intuitiveEatingMode}
            divided
          />
          <Macro
            label={t('food.macros.carbsLegend')}
            value={macro(macros.carbs)}
            color={theme.colors.status.brandPale}
            blurred={intuitiveEatingMode}
            divided
          />
          <Macro
            label={t('food.macros.fatLegend')}
            value={macro(macros.fat)}
            color={theme.colors.status.amber}
            blurred={intuitiveEatingMode}
            divided
          />
        </View>
      </GenericCard>
    </View>
  );
}
