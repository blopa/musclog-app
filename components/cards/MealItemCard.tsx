import { Bookmark, MoreVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedStatStrip } from '@/components/skin/PlatedStatStrip';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { IconButton } from '@/components/theme/IconButton';
import { MenuButton } from '@/components/theme/MenuButton';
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

const PLATED_PHOTO_SIZE = 56;
const MIN_WIDTH_WITH_FAVORITE = 306;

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
  const calorieText = `${intuitiveEatingMode ? '0' : formatRoundedDecimal(toDisplay(calories), 2)} ${unitLabel}`;
  const photo =
    imageUrl && !imageFailed ? (
      <Image
        source={{ uri: imageUrl }}
        className="h-full w-full"
        resizeMode="cover"
        onError={handleImageError}
      />
    ) : (
      <MealMacroIcon
        macros={macroGrams}
        size={isPlated(theme.skin) ? PLATED_PHOTO_SIZE : theme.size[24]}
      />
    );
  const favoriteLabel = t('common.joinBullet', {
    first: isFavorite
      ? t('food.meals.manageMealData.removeFromFavorites')
      : t('food.meals.manageMealData.addToFavorites'),
    second: title,
  });

  if (isPlated(theme.skin)) {
    const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];
    const macro = (value: string) =>
      intuitiveEatingMode ? t('common.weightFormatG', { value: 0 }) : value;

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
                height: PLATED_PHOTO_SIZE,
                overflow: 'hidden',
                width: PLATED_PHOTO_SIZE,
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
              { label: unitLabel, value: calorieText.replace(` ${unitLabel}`, '') },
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
            {photo}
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
              {calorieText}
            </Text>
          </View>
          {onToggleFavorite ? (
            <View
              className="absolute"
              style={{ top: theme.offset.badge, left: theme.offset.badge }}
            >
              <IconButton
                icon={Bookmark}
                filled={isFavorite}
                variant="media"
                size="sm"
                accessibilityLabel={favoriteLabel}
                accessibilityState={{ selected: isFavorite }}
                onPress={onToggleFavorite}
              />
            </View>
          ) : null}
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
                {joinedTags}
              </Text>
            </View>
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
