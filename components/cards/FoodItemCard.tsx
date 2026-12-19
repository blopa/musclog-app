import type { LucideIcon } from 'lucide-react-native';
import {
  Apple,
  ChevronRight,
  Coffee,
  Droplet,
  EggFried,
  Flame,
  LucideScale,
  Soup,
  UtensilsCrossed,
  Wheat,
  Zap,
} from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Text, useWindowDimensions, View } from 'react-native';

import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { MenuButton } from '@/components/theme/MenuButton';
import {
  SKELETON_HIDDEN_PROPS,
  SkeletonLoader,
  useSkeletonMask,
} from '@/components/theme/SkeletonLoader';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

import { CardSelectionCheck } from './CardSelectionCheck';
import { GenericCard } from './GenericCard';

type FoodItemCardProps = {
  name: string;
  description?: string;
  calories: number;
  image?: ImageSourcePropType;
  onPress?: () => void;
  onMorePress?: () => void;
  onLongPress?: () => void;
  selectionMode?: boolean;
  selected?: boolean;
  protein?: number;
  carbs?: number;
  fat?: number;
  portion?: number;
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'other';
  variant?: 'default' | 'compact';
  intuitiveMode?: boolean;
  timeLabel?: string;
  isLoading?: boolean;
};

const MacroItem = ({
  icon: Icon,
  value,
  label,
  unit,
  shortLabel,
  valueMode = 'decimal1',
  intuitiveMode = false,
}: {
  icon: LucideIcon;
  value: number;
  label?: string;
  unit?: string;
  shortLabel?: string;
  valueMode?: 'integer' | 'decimal1';
  intuitiveMode?: boolean;
}) => {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();

  const isNarrow = windowWidth < 380;
  const displayLabel = isNarrow && shortLabel ? shortLabel : label;
  const displayValue =
    valueMode === 'integer'
      ? formatInteger(Math.round(value), { useGrouping: false })
      : formatRoundedDecimal(value, 1);

  return (
    <View className="flex-row items-center gap-1">
      <Icon size={12} color={theme.colors.text.secondary} />
      <Text
        className="text-xs tabular-nums text-text-secondary"
        style={intuitiveMode ? blurFilter(4) : undefined}
      >
        {t('food.macroValueFormat', {
          value: intuitiveMode ? '0' : displayValue,
          unit: unit || '',
          label: displayLabel || '',
        })}
      </Text>
    </View>
  );
};

const MEAL_ICON_MAP = {
  breakfast: EggFried,
  lunch: Soup,
  dinner: UtensilsCrossed,
  snack: Apple,
  other: Coffee,
} as const;

export const FoodItemCard = memo(function FoodItemCard({
  name,
  description,
  calories,
  image,
  onPress,
  onMorePress,
  onLongPress,
  selectionMode = false,
  selected = false,
  protein,
  carbs,
  fat,
  mealType,
  portion,
  variant = 'default',
  intuitiveMode = false,
  timeLabel,
  isLoading = false,
}: FoodItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const [imageError, setImageError] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return false;
      }

      if (image) {
        return false;
      }

      return previous.value;
    },
    [image]
  );
  const imageUri =
    image && typeof image === 'object' && !Array.isArray(image) && 'uri' in image
      ? image.uri
      : undefined;
  const MealIcon = mealType ? (MEAL_ICON_MAP[mealType] ?? UtensilsCrossed) : UtensilsCrossed;

  const p = protein ?? 0;
  const c = carbs ?? 0;
  const f = fat ?? 0;
  const g = gramsToDisplay(portion ?? 0, units);
  const massUnit = getMassUnitLabel(units);
  const macroUnit = t('common.units.g');
  const mask = useSkeletonMask(isLoading, theme.colors.background.ink10);

  const handleImageError = () => {
    setImageError(true);
  };

  let trailingControl = null;
  if (isLoading) {
    trailingControl = (
      <View className="h-8 w-8 flex-shrink-0 items-center justify-center">
        <SkeletonLoader
          width={theme.size['1']}
          height={theme.size['5']}
          color={theme.colors.background.ink10}
        />
      </View>
    );
  } else if (selectionMode) {
    trailingControl = <CardSelectionCheck selected={selected} />;
  } else if (onMorePress) {
    trailingControl = (
      <MenuButton
        size="md"
        onPress={onMorePress}
        className="flex-shrink-0"
        accessibilityLabel={t('common.a11y.moreOptions')}
        testID="food-item-menu"
      />
    );
  } else if (onPress) {
    trailingControl = (
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.tertiary}
      />
    );
  }

  let thumbnail = null;
  if (!isLoading) {
    thumbnail =
      !image || imageError ? (
        <View className="flex-1 items-center justify-center">
          <MealIcon size={theme.iconSize.lg} color={theme.colors.text.secondary} />
        </View>
      ) : (
        <ZoomableThumbnail uri={imageUri} style={{ width: '100%', height: '100%' }}>
          <Image
            source={image}
            className="h-full w-full"
            resizeMode="cover"
            onError={handleImageError}
          />
        </ZoomableThumbnail>
      );
  }

  const card = (
    <GenericCard
      variant="flat"
      isPressable={!!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      selected={selected}
    >
      <View
        className={`flex-row items-center gap-3 px-4 ${variant === 'compact' ? 'py-2' : 'py-3'}`}
      >
        <View
          className={`flex-shrink-0 overflow-hidden rounded-control ${
            variant === 'compact' ? 'h-10 w-10' : 'h-12 w-12'
          }`}
          style={{
            backgroundColor: isLoading
              ? theme.colors.background.ink10
              : theme.colors.background.hairline,
          }}
        >
          {thumbnail}
        </View>
        <View className="min-w-0 flex-1">
          {mask(
            <Text
              className="mb-0.5 text-base font-medium text-text-primary"
              numberOfLines={variant === 'compact' ? 1 : 2}
            >
              {name}
            </Text>,
            'w-2/5'
          )}
          {description && variant === 'default' ? (
            <Text className="mb-1 truncate text-sm text-text-secondary">{description}</Text>
          ) : null}
          {mask(
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-0.5">
              {timeLabel ? (
                <Text className="text-xs font-semibold tabular-nums text-text-primary">
                  {timeLabel}
                </Text>
              ) : null}
              <MacroItem icon={LucideScale} value={g} unit={massUnit} />
              <MacroItem
                icon={Flame}
                value={toDisplay(calories)}
                label={unitLabel}
                valueMode="integer"
                intuitiveMode={intuitiveMode}
              />
            </View>
          )}
          {variant === 'default'
            ? mask(
                <View className="flex-row flex-wrap items-center gap-x-3 gap-y-0.5">
                  <MacroItem
                    icon={Zap}
                    value={p}
                    label={t('food.macros.protein')}
                    shortLabel={t('food.macros.proteinShort')}
                    unit={macroUnit}
                    intuitiveMode={intuitiveMode}
                  />
                  <MacroItem
                    icon={Wheat}
                    value={c}
                    label={t('food.macros.carbs')}
                    shortLabel={t('food.macros.carbsShort')}
                    unit={macroUnit}
                    intuitiveMode={intuitiveMode}
                  />
                  <MacroItem
                    icon={Droplet}
                    value={f}
                    label={t('food.macros.fat')}
                    shortLabel={t('food.macros.fatShort')}
                    unit={macroUnit}
                    intuitiveMode={intuitiveMode}
                  />
                </View>
              )
            : null}
        </View>
        {trailingControl}
      </View>
    </GenericCard>
  );

  return isLoading ? <View {...SKELETON_HIDDEN_PROPS}>{card}</View> : card;
});
