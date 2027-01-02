import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight, Droplet, Flame, LucideScale, Wheat, Zap } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import {
  SKELETON_HIDDEN_PROPS,
  SkeletonLoader,
  useSkeletonMask,
} from 'platework/src/components/SkeletonLoader';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { ENERGY_TONE, MACRO_TONES } from '@/constants/macroTones';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

import { CardSelectionCheck } from './CardSelectionCheck';
import { MacroItem, MacroLine, MacroRow } from './MacroItem';

type FoodItemCardProps = {
  id?: string;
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
  fiber?: number;
  portion?: number;
  variant?: 'default' | 'compact';
  timeLabel?: string;
  isLoading?: boolean;
};

const AmountItem = ({ icon, value, unit }: { icon: LucideIcon; value: number; unit: string }) => {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();

  return (
    <MacroLine
      icon={icon}
      tone="paper"
      text={t('food.macroValueFormat', {
        value: formatRoundedDecimal(value, 1),
        unit,
        label: '',
      })}
    />
  );
};

export const FoodItemCard = memo(function FoodItemCard({
  id,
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
  fiber,
  portion,
  variant = 'default',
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

  const thumbnailSize = variant === 'compact' ? theme.size['10'] : theme.size['12'];
  let thumbnail = null;
  if (!isLoading) {
    thumbnail =
      !image || imageError ? (
        <MealMacroIcon macros={{ protein, carbs, fat, fiber }} id={id} size={thumbnailSize} />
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

  const accessibilityActions = [
    ...(onLongPress ? [{ name: 'longpress', label: t('common.a11y.select') }] : []),
    ...(onMorePress ? [{ name: 'more', label: t('common.a11y.moreOptions') }] : []),
  ];

  const card = (
    <GenericCard
      variant="flat"
      isPressable={!!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      selected={selected}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'longpress') {
          onLongPress?.();
        } else if (nativeEvent.actionName === 'more') {
          onMorePress?.();
        }
      }}
    >
      <View
        className={`flex-row items-center gap-3 px-4 ${variant === 'compact' ? 'py-2' : 'py-3'}`}
      >
        <View
          className="flex-shrink-0 overflow-hidden rounded-control"
          style={{
            width: thumbnailSize,
            height: thumbnailSize,
            ...(isLoading ? { backgroundColor: theme.colors.background.ink10 } : undefined),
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
            <MacroRow>
              {timeLabel ? (
                <Text className="text-xs font-semibold tabular-nums text-text-primary">
                  {timeLabel}
                </Text>
              ) : null}
              <AmountItem icon={LucideScale} value={g} unit={massUnit} />
              <MacroItem
                icon={Flame}
                tone={ENERGY_TONE}
                value={toDisplay(calories)}
                label={unitLabel}
                valueMode="integer"
              />
            </MacroRow>
          )}
          {variant === 'default'
            ? mask(
                <MacroRow>
                  <MacroItem
                    icon={Zap}
                    tone={MACRO_TONES.protein}
                    value={p}
                    label={t('food.macros.protein')}
                    shortLabel={t('food.macros.proteinShort')}
                    unit={macroUnit}
                  />
                  <MacroItem
                    icon={Wheat}
                    tone={MACRO_TONES.carbs}
                    value={c}
                    label={t('food.macros.carbs')}
                    shortLabel={t('food.macros.carbsShort')}
                    unit={macroUnit}
                  />
                  <MacroItem
                    icon={Droplet}
                    tone={MACRO_TONES.fat}
                    value={f}
                    label={t('food.macros.fat')}
                    shortLabel={t('food.macros.fatShort')}
                    unit={macroUnit}
                  />
                </MacroRow>
              )
            : null}
        </View>
        {trailingControl}
      </View>
    </GenericCard>
  );

  return isLoading ? <View {...SKELETON_HIDDEN_PROPS}>{card}</View> : card;
});
