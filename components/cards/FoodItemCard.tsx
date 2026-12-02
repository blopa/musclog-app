import type { LucideIcon } from 'lucide-react-native';
import { Droplet, Flame, LucideScale, Wheat, Zap } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Text, useWindowDimensions, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { MenuButton } from '@/components/theme/MenuButton';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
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
  variant?: 'default' | 'compact';
  intuitiveMode?: boolean;
  timeLabel?: string;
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
  portion,
  variant = 'default',
  intuitiveMode = false,
  timeLabel,
}: FoodItemCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const imageUri =
    image && typeof image === 'object' && !Array.isArray(image) && 'uri' in image
      ? image.uri
      : undefined;
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUri);
  const tileSize = variant === 'compact' ? theme.size[10] : theme.size[12];

  const p = protein ?? 0;
  const c = carbs ?? 0;
  const f = fat ?? 0;
  const g = gramsToDisplay(portion ?? 0, units);
  const massUnit = getMassUnitLabel(units);
  const macroUnit = t('common.units.g');

  let trailingControl = null;
  if (selectionMode) {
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
  }

  return (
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
          style={{ backgroundColor: theme.colors.background.hairline }}
        >
          {!image || imageFailed ? (
            <MealMacroIcon macros={{ protein: p, carbs: c, fat: f }} size={tileSize} />
          ) : (
            <ZoomableThumbnail uri={imageUri} style={{ width: '100%', height: '100%' }}>
              <Image
                source={image}
                className="h-full w-full"
                resizeMode="cover"
                onError={handleImageError}
              />
            </ZoomableThumbnail>
          )}
        </View>
        <View className="min-w-0 flex-1">
          <Text
            className="mb-0.5 text-base font-medium text-text-primary"
            numberOfLines={variant === 'compact' ? 1 : 2}
          >
            {name}
          </Text>
          {description && variant === 'default' ? (
            <Text className="mb-1 truncate text-sm text-text-secondary">{description}</Text>
          ) : null}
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
          {variant === 'default' ? (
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
          ) : null}
        </View>
        {trailingControl}
      </View>
    </GenericCard>
  );
});
