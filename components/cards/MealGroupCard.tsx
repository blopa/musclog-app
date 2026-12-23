import type { LucideIcon } from 'lucide-react-native';
import { Droplet, Flame, Wheat, Zap } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { MenuButton } from '@/components/theme/MenuButton';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';

import { CardSelectionCheck } from './CardSelectionCheck';
import { GenericCard } from './GenericCard';

type MealGroupCardProps = {
  id?: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl?: string;
  onPress?: () => void;
  onMorePress?: () => void;
  onLongPress?: () => void;
  selectionMode?: boolean;
  selected?: boolean;
  intuitiveMode?: boolean;
  variant?: 'default' | 'compact';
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
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();

  const displayValue =
    valueMode === 'integer'
      ? formatInteger(Math.round(value), { useGrouping: false })
      : formatRoundedDecimal(value, 1);

  return (
    <View className="flex-row items-center gap-1">
      <Icon size={12} color={theme.colors.text.secondary} />
      <Text
        className="text-xs text-text-secondary"
        style={intuitiveMode ? blurFilter(4) : undefined}
      >
        {t('food.macroValueFormat', {
          value: intuitiveMode ? '0' : displayValue,
          unit: unit || '',
          label: label || shortLabel || '',
        })}
      </Text>
    </View>
  );
};

export const MealGroupCard = memo(function MealGroupCard({
  id,
  name,
  calories,
  protein,
  carbs,
  fat,
  imageUrl,
  onPress,
  onMorePress,
  onLongPress,
  selectionMode = false,
  selected = false,
  intuitiveMode = false,
  variant = 'default',
  timeLabel,
}: MealGroupCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const isCompact = variant === 'compact';

  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUrl);
  const tileSize = isCompact ? theme.size[10] : theme.size[16];

  let trailingControl = null;
  if (selectionMode) {
    trailingControl = <CardSelectionCheck selected={selected} />;
  } else if (onMorePress) {
    trailingControl = (
      <MenuButton
        accessibilityLabel={t('common.a11y.moreOptions')}
        size="md"
        onPress={onMorePress}
        className="flex-shrink-0"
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
      <View className={`flex-row items-center ${isCompact ? 'gap-3 px-4 py-2' : 'gap-4 p-4'}`}>
        <View
          className={`flex-shrink-0 items-center justify-center overflow-hidden rounded-control ${
            isCompact ? 'h-10 w-10' : 'h-16 w-16'
          }`}
        >
          {imageUrl && !imageFailed ? (
            <ZoomableThumbnail uri={imageUrl}>
              <Image
                source={{ uri: imageUrl }}
                className={isCompact ? 'h-10 w-10' : 'h-16 w-16'}
                resizeMode="cover"
                onError={handleImageError}
              />
            </ZoomableThumbnail>
          ) : (
            <MealMacroIcon macros={{ protein, carbs, fat }} size={tileSize} id={id} />
          )}
        </View>

        <View className="min-w-0 flex-1">
          <View className="mb-1 flex-row items-center gap-2">
            <Text
              className={`flex-1 font-semibold text-text-primary ${isCompact ? 'text-base' : 'text-lg'}`}
              numberOfLines={isCompact ? 1 : 2}
            >
              {name}
            </Text>
            <View
              className="rounded-tag px-2 py-0.5"
              style={{ backgroundColor: theme.colors.status.indigo10 }}
            >
              <Text className="text-xs font-semibold" style={{ color: theme.colors.status.indigo }}>
                {t('food.mealGroup.badge')}
              </Text>
            </View>
          </View>

          <View className="mb-0.5 flex-row flex-wrap items-center gap-x-3 gap-y-0.5">
            {timeLabel ? (
              <Text className="text-xs font-semibold tabular-nums text-text-primary">
                {timeLabel}
              </Text>
            ) : null}
            <MacroItem
              icon={Flame}
              value={toDisplay(calories)}
              label={unitLabel}
              valueMode="integer"
              intuitiveMode={intuitiveMode}
            />
          </View>

          {isCompact ? null : (
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-0.5">
              <MacroItem
                icon={Zap}
                value={protein}
                label={t('food.macros.protein')}
                shortLabel={t('food.macros.proteinShort')}
                unit="g"
                intuitiveMode={intuitiveMode}
              />
              <MacroItem
                icon={Wheat}
                value={carbs}
                label={t('food.macros.carbs')}
                shortLabel={t('food.macros.carbsShort')}
                unit="g"
                intuitiveMode={intuitiveMode}
              />
              <MacroItem
                icon={Droplet}
                value={fat}
                label={t('food.macros.fat')}
                shortLabel={t('food.macros.fatShort')}
                unit="g"
                intuitiveMode={intuitiveMode}
              />
            </View>
          )}
        </View>

        {trailingControl}
      </View>
    </GenericCard>
  );
});
